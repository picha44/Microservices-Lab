# API Gateway Design Document
## Microservices E-Commerce System

### 1. System Architecture

The API Gateway is the main entry point for clients. It runs on port 8080 and routes incoming requests to the appropriate microservices.

The system consists of four services:

- **API Gateway:** Port 8080 — Handles routing, authentication, authorization, and rate limiting.
- **Product Service:** Port 3001 — Manages product information and inventory.
- **Cart Service:** Port 3002 — Manages shopping carts and retrieves product information.
- **Order Service:** Port 3003 — Handles order creation, cancellation, and payment processing.

Each microservice manages its own database. Services communicate with each other through HTTP APIs.

### 2. API Routing and Access Control

| Public Route | Upstream Route | Access |
|---|---|---|
| GET /api/products/** | /products/** | Public |
| POST /api/products/** | /products/** | Admin |
| PUT /api/products/** | /products/** | Admin |
| DELETE /api/products/** | /products/** | Admin |
| /api/cart/** | /cart/** | Authenticated User |
| /api/orders/** | /orders/** | Authenticated User |
| POST /auth/login | Gateway | Public |
| GET /auth/me | Gateway | JWT Required |
| GET /health | Gateway | Public |
| GET /healthz | Gateway | Public |
| /internal/** | None | Blocked |

### 3. Authentication and Security

The API Gateway uses JSON Web Tokens (JWT) to authenticate users.

- Users must log in to receive a JWT.
- Protected routes require a valid JWT.
- Role-based authorization restricts product management to administrators.
- User identity is derived from the verified JWT rather than trusting client-provided identity headers.
- Rate limiting protects the login endpoint against repeated failed attempts.
- Internal endpoints are not accessible through the public gateway.

### 4. Request Handling

The gateway forwards requests to the appropriate backend service and returns the service response to the client.

It also handles request validation, request IDs, upstream timeouts, and error responses.

The gateway provides:
- `/healthz` for gateway health.
- `/health` for checking the availability of backend services.
- HTTP 404 for unknown routes.
- HTTP 401 for unauthenticated requests.
- HTTP 403 for unauthorized requests.

### 5. Testing and Verification

The API Gateway was tested through the end-to-end test suite.

Verified results include:
- Public product access.
- JWT authentication.
- Admin-only product creation.
- Protection against user identity spoofing.
- Rate limiting for repeated login failures.
- Unknown route handling.
- Internal endpoint protection.

The complete E2E test suite passed with **26 passed and 0 failed**.

### 6. Conclusion

The API Gateway provides centralized routing and security for the microservices system. It improves service organization, protects backend APIs, and provides a single entry point for client requests.
