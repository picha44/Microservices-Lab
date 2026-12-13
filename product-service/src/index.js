
const express = require('express');
const { pool, waitForDb, migrate } = require('./db');

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT || 3001);

const httpError = (status, code, extra = {}) =>
  Object.assign(new Error(code), { status, code, ...extra });

function validateProduct(body, { partial = false } = {}) {
  const errors = [];
  const { name, description, price, stock } = body;

  if (!partial || name !== undefined) {
    if (typeof name !== 'string' || name.trim() === '')
      errors.push('name is required');
  }

  if (!partial || price !== undefined) {
    if (typeof price !== 'number' || price < 0)
      errors.push('price must be a number >= 0');
  }

  if (stock !== undefined && (!Number.isInteger(stock) || stock < 0))
    errors.push('stock must be an integer >= 0');

  if (description !== undefined && typeof description !== 'string')
    errors.push('description must be a string');

  if (errors.length)
    throw httpError(400, 'VALIDATION_ERROR', { details: errors });
}

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ service: 'product-service', status: 'UP', db: 'UP' });
  } catch {
    res.status(503).json({
      service: 'product-service',
      status: 'DOWN',
      db: 'DOWN'
    });
  }
});

// GET all products

// RESERVE stock for an order
app.post('/internal/stock/reserve', async (req, res, next) => {
  const { orderRef, items } = req.body;

  if (!orderRef || !Array.isArray(items) || !items.length) {
    return res.status(400).json({ error: 'INVALID_RESERVATION' });
  }

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [existing] = await conn.query(
      'SELECT status FROM stock_reservations WHERE order_ref = ? FOR UPDATE',
      [orderRef]
    );

    if (existing.length) {
      if (existing[0].status === 'RESERVED') {
        await conn.commit();
        return res.json({ orderRef, status: 'RESERVED' });
      }
      throw httpError(409, 'RESERVATION_ALREADY_RELEASED');
    }

    for (const item of items) {
      const productId = Number(item.productId);
      const qty = Number(item.qty);

      if (!Number.isInteger(productId) || !Number.isInteger(qty) || qty <= 0) {
        throw httpError(400, 'INVALID_ITEM');
      }

      const [result] = await conn.query(
        'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
        [qty, productId, qty]
      );

      if (!result.affectedRows) {
        throw httpError(409, 'INSUFFICIENT_STOCK');
      }
    }

    await conn.query(
      `INSERT INTO stock_reservations (order_ref, items, status)
       VALUES (?, ?, 'RESERVED')`,
      [orderRef, JSON.stringify(items)]
    );

    await conn.commit();
    res.json({ orderRef, status: 'RESERVED' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// RELEASE reserved stock
app.post('/internal/stock/release', async (req, res, next) => {
  const { orderRef } = req.body;

  if (!orderRef) {
    return res.status(400).json({ error: 'INVALID_ORDER_REF' });
  }

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      'SELECT * FROM stock_reservations WHERE order_ref = ? FOR UPDATE',
      [orderRef]
    );

    if (!rows.length) {
      throw httpError(404, 'RESERVATION_NOT_FOUND');
    }

    if (rows[0].status === 'RELEASED') {
      await conn.commit();
      return res.json({ orderRef, status: 'RELEASED' });
    }

    const items = JSON.parse(rows[0].items);

    for (const item of items) {
      await conn.query(
        'UPDATE products SET stock = stock + ? WHERE id = ?',
        [Number(item.qty), Number(item.productId)]
      );
    }

    await conn.query(
      `UPDATE stock_reservations
       SET status = 'RELEASED' WHERE order_ref = ?`,
      [orderRef]
    );

    await conn.commit();
    res.json({ orderRef, status: 'RELEASED' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

app.get('/products', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const offset = Number(req.query.offset) || 0;
    const q = req.query.q ? `%${req.query.q}%` : '%';

    const [rows] = await pool.query(
      'SELECT * FROM products WHERE name LIKE ? ORDER BY id LIMIT ? OFFSET ?',
      [q, limit, offset]
    );

    res.json({ data: rows, limit, offset });
  } catch (err) {
    next(err);
  }
});

// GET product by ID
app.get('/products/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM products WHERE id = ?',
      [req.params.id]
    );

    if (!rows.length) throw httpError(404, 'PRODUCT_NOT_FOUND');

    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// CREATE product
app.post('/products', async (req, res, next) => {
  try {
    validateProduct(req.body);

    const {
      name,
      description = null,
      price,
      stock = 0
    } = req.body;

    const [r] = await pool.query(
      'INSERT INTO products (name, description, price, stock) VALUES (?, ?, ?, ?)',
      [name.trim(), description, price, stock]
    );

    const [rows] = await pool.query(
      'SELECT * FROM products WHERE id = ?',
      [r.insertId]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// UPDATE product
app.put('/products/:id', async (req, res, next) => {
  try {
    validateProduct(req.body, { partial: true });

    const fields = ['name', 'description', 'price', 'stock']
      .filter((f) => req.body[f] !== undefined);

    if (!fields.length) throw httpError(400, 'NO_FIELDS_TO_UPDATE');

    const sql = `UPDATE products SET ${fields.map((f) => `${f} = ?`).join(', ')} WHERE id = ?`;

    const [r] = await pool.query(
      sql,
      [...fields.map((f) => req.body[f]), req.params.id]
    );

    if (!r.affectedRows) throw httpError(404, 'PRODUCT_NOT_FOUND');

    const [rows] = await pool.query(
      'SELECT * FROM products WHERE id = ?',
      [req.params.id]
    );

    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// DELETE product
app.delete('/products/:id', async (req, res, next) => {
  try {
    const [r] = await pool.query(
      'DELETE FROM products WHERE id = ?',
      [req.params.id]
    );

    if (!r.affectedRows) throw httpError(404, 'PRODUCT_NOT_FOUND');

    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// 404 handler
app.use((req, res) =>
  res.status(404).json({ error: 'NOT_FOUND' })
);

// Error handler
app.use((err, req, res, next) => {
  const status = err.status || 500;

  if (status >= 500) console.error(err);

  res.status(status).json({
    error: err.code || (status < 500 ? 'BAD_REQUEST' : 'INTERNAL_ERROR'),
    ...(err.details && { details: err.details })
  });
});

// Start server
(async () => {
  await waitForDb();
  await migrate();
  app.listen(PORT, () =>
    console.log(`product-service listening on :${PORT}`)
  );
})();

