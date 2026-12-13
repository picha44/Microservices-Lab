# Microservices Lab — Experiment Report

## 1. Experiments and Actual Results

### Experiment 1: Graceful Degradation
**Objective:** Test system behavior when Product Service becomes unavailable.

**Procedure:**
- Added an item to Alice's cart.
- Stopped Product Service using `docker compose stop product-service`.
- Sent a GET request to `/api/cart` through the API Gateway.

**Actual Result:**
- HTTP Status: 200 OK
- Cart items were still returned.
- Product availability was `null`.
- Total was `0`.
- Response included `"degraded": true`.

**Conclusion:** Cart Service continued working when Product Service was unavailable.

### Experiment 2: Circuit Breaker
**Objective:** Test the Circuit Breaker mechanism.

**Procedure:**
- Tested the CircuitBreaker class directly using Node.js.
- Simulated three consecutive failures.
- Tested the recovery timeout and a successful request.

**Actual Result:**
- Initial state: CLOSED.
- After two failures: CLOSED.
- After three failures: OPEN.
- Requests were blocked while OPEN.
- After 10 seconds: HALF_OPEN.
- After a successful request: CLOSED.

**Conclusion:** The Circuit Breaker prevents repeated requests to an unavailable service and allows recovery testing.

### Experiment 3: Saga Pattern and Compensation
**Objective:** Verify that failed orders restore reserved stock.

**Procedure:**
- Created an order with the payment failure simulation header `X-Simulate-Payment: fail`.
- Checked the order response and product stock.

**Actual Result:**
- HTTP Status: 402 Payment Required.
- Order status: FAILED.
- Compensation successfully restored product stock.
- E2E test confirmed stock returned to 3.

**Conclusion:** Saga compensation successfully restored inventory after payment failure.

### Experiment 4: Idempotency
**Objective:** Prevent duplicate orders when the same request is submitted multiple times.

**Procedure:**
- Created an order with an `Idempotency-Key`.
- Repeated the same request using the same key.

**Actual Result:**
- First request returned HTTP 201.
- Second request returned HTTP 200.
- Both responses referred to the same order ID.
- Response included `Idempotent-Replayed: true`.

**Conclusion:** Idempotency prevents duplicate order creation.

### Experiment 5: Order Cancellation and Stock Release
**Objective:** Verify that cancelling an order releases reserved stock.

**Procedure:**
- Reserved stock for an existing order.
- Sent a cancellation request to `/orders/3/cancel`.
- Checked product stock after cancellation.

**Actual Result:**
- Reservation returned HTTP 200 with status RESERVED.
- Cancellation returned HTTP 200 with status CANCELLED.
- Product stock was restored to 50.
- Repeating the release operation did not add stock twice.

**Conclusion:** The cancellation and stock release process worked correctly.

## 2. Technical Reasoning

1. **Connection Pool:** Connection pools reuse database connections and control concurrent requests. Appropriate pool sizes help prevent MySQL connection exhaustion.

2. **Database Separation:** Each microservice owns its database. Services communicate through HTTP APIs, reducing direct database dependencies while introducing network latency and possible partial failures.

3. **API Gateway Security:** Forwarding all incoming headers can allow identity spoofing. The gateway verifies JWT tokens and derives user identity from authenticated claims.

4. **Authentication and Rate Limiting:** JWT authentication and role-based authorization protect restricted endpoints. Rate limiting helps reduce repeated login attempts and abuse.

5. **Saga and Idempotency:** Saga compensation restores stock when an order fails or is cancelled. Idempotency keys prevent repeated order requests from creating duplicate orders.

## 3. End-to-End Test Summary

The integrated E2E test was executed using:

`node tests/e2e.mjs`

**Actual Test Result: 26 passed, 0 failed.**

The tests covered:
- Gateway routing
- Authentication and access control
- Cart operations
- Product stock validation
- Saga compensation
- Idempotency
- Order cancellation
- User authorization

## 4. Conclusion

The Microservices E-Commerce System successfully passed all 26 end-to-end tests. The implementation demonstrates service communication, authentication, inventory management, fault handling, Saga compensation, and idempotent order processing.

Screenshots of actual test results should be attached as supporting evidence.