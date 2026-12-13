# Microservices E-Commerce System

## Project Overview
This project is a microservices-based e-commerce system built with Node.js, Express.js, and MySQL. It consists of four independent services that communicate through an API Gateway.

## Services Architecture

1. **Product Service (Port 3001)**
   - Manage products and product inventory.
   - Reserve and release stock.
   - Provide product information.

2. **Cart Service (Port 3002)**
   - Add, update, and remove cart items.
   - Calculate cart totals.
   - Retrieve product information.

3. **Order Service (Port 3003)**
   - Create and cancel orders.
   - Implement Saga Pattern for order processing.
   - Support Idempotency-Key to prevent duplicate orders.
   - Handle payment failures and stock compensation.

4. **API Gateway (Port 8080)**
   - Route requests to backend services.
   - Handle JWT authentication and authorization.
   - Apply rate limiting.
   - Prevent user identity spoofing.

## Technologies Used
- Node.js
- Express.js
- MySQL
- Docker
- Docker Compose
- JWT Authentication

## How to Run

Start all services using Docker Compose:

```bash
docker compose up -d --build
```

Check container status:

```bash
docker compose ps
```

Check API Gateway health:

```bash
curl http://localhost:8080/health
```

## Testing

Run the End-to-End tests:

```bash
node tests/e2e.mjs
```

### Test Results

**26 passed, 0 failed**

All 26 end-to-end tests passed, covering:
- Gateway routing
- Authentication and access control
- Cart operations
- Saga Pattern
- Idempotency
- Stock compensation
- Order cancellation
- Graceful handling of insufficient stock

## Project Structure

```text
microservices-lab/
├── product-service/
├── cart-service/
├── order-service/
├── gateway/
├── db/
├── tests/
├── docker-compose.yml
└── README.md
```

## Conclusion

The project successfully implements a microservices-based e-commerce system with service communication, authentication, inventory management, order processing, fault handling, and automated end-to-end testing.
