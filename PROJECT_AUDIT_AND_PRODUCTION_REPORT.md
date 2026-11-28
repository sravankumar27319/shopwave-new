# ShopWave — Project Audit, Execution & Performance Report

**Date:** 2026-11-28  
**Workspace:** `c:\Users\win 10\Downloads\shopwave-main`  
**Overall Classification:** **FUNCTIONALLY TESTED / RUNNING WITH ISSUES**

---

## A. System Architecture

| Layer | Stack & Details |
| :--- | :--- |
| **Frontend** | React + Vite + Tailwind CSS (`frontend/`), TanStack Query, customer storefront + 10 `/admin/*` routes guarded by `ProtectedRoute requiredRole="ADMIN"` |
| **Backend** | Node.js + Express 5 + TypeScript (`backend/`), `rawBody` capture for webhooks, rate limiters, `/api/health` endpoint |
| **Database** | Neon PostgreSQL (`ep-red-mud-b4oo2l91-pooler.c-6.us-east-2.aws.neon.tech`) via Prisma ORM (9 migrations applied, 16+ models including `User`, `RefreshToken`, `Address`, `Category`, `Product`, `ProductImage`, `Cart`, `CartItem`, `Wishlist`, `WishlistItem`, `Order`, `OrderItem`, `Payment`, `Review`, `Inventory`, `StockReservation`, `InventoryMovement`, `OrderStatusHistory`, `HomepageSection`, `AdminActivityLog`, `WebhookEvent`, `EmailNotification`) |
| **Payments** | Razorpay Test Mode SDK (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in `backend/.env`) |
| **Email** | Nodemailer SMTP outbox (`smtp.gmail.com:587` STARTTLS configured via backend environment variables) |
| **Deployment Artifacts** | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` (created; not yet built with Docker) |

---

## B. Requirement Audit & Gap Analysis

### Implemented & Verified
- Customer storefront: Homepage, product listing with pagination/sorting/search, category filtering, product detail view, shopping cart (`/api/cart`, `/api/cart/items`), wishlist (`/api/wishlist`, `/api/wishlist/items`), checkout, order history (`/api/orders`).
- Admin dashboard: 10 `/admin/*` routes, `/api/admin/dashboard`, `/api/admin/analytics`, `/api/admin/orders`, `/api/admin/logs`.
- Inventory concurrency control: `Inventory`, `StockReservation`, `InventoryMovement` models and atomic reservation tests verified against live Neon PostgreSQL.
- Razorpay order creation, payment verification, and webhook signature validation.

### Identified Gaps & Environment Limitations
1. **Customer Account Pages:** Customer profile and password-reset pages are not implemented.
2. **Cloudinary Configuration:** `CLOUDINARY_CLOUD_NAME` is blank in `backend/.env`.
3. **Local TLS Proxy Interference:** A local TLS-intercepting proxy caused:
   - `npm run test:email` to fail with `SMTP connection failed: self-signed certificate in certificate chain`.
   - `npm audit --omit=dev` (in both `backend/` and `frontend/`) to fail with `unable to verify the first certificate`.
4. **k6 CLI Missing:** `k6` is not installed on this Windows host; k6 test scripts (`performance-tests/smoke-test.js`, `load-test.js`, `stress-test.js`, `spike-test.js`) were authored, and live load benchmarks were executed with `performance-tests/node-benchmark.ts`.
5. **Docker Build Untested:** `backend/Dockerfile`, `frontend/Dockerfile`, and `docker-compose.yml` have not been built/run via Docker in this environment.

---

## C. Website Access & Dev Admin Credentials

- **Frontend URL:** `http://localhost:5173` (verified `200 OK`)
- **Backend API URL:** `http://127.0.0.1:5000` (verified `/api/health` connected to Neon)
- **Dev Admin Account** (provisioned via `npx tsx src/scripts/ensureAdmin.ts` in Neon PostgreSQL):
  - **Email:** `admin@shopwave.local`
  - **Temporary Password:** `Admin!784fa7bb317b`

---

## D. Build & Functional Test Results

### Builds & Automated Test Suites
- **Backend TypeScript Build (`cd backend && npm run build`):** Passed (`0` errors).
- **Frontend Vite Build (`cd frontend && npm run build`):** Passed (`dist/assets/index-61J_z7M0.js` `452.27 kB`, `dist/assets/index-Bz-yGEUK.css` `47.75 kB`).
- **Prisma Migrations (`npx prisma migrate deploy`):** All 9 migrations applied to Neon PostgreSQL.
- **Inventory Concurrency Tests (`npm run test:inventory`):** `6 passed, 0 failed` on live Neon PostgreSQL.
- **Razorpay Verification Tests (`npx tsx src/tests/razorpay-verification.test.ts`):** `3 passed, 0 failed`.
- **API Smoke Tests (`npx tsx src/tests/api-smoke.test.ts`):** `8 passed, 0 failed`.
- **SMTP Email Test (`npm run test:email`):** Failed (`SMTP connection failed: self-signed certificate in certificate chain`).

### Live E2E Authenticated API Verification (`http://127.0.0.1:5000`)
| Step | Endpoint | HTTP Status | Latency (ms) |
| :--- | :--- | :---: | :---: |
| Admin Login | `POST /api/auth/login` | `200` | `2745.8` |
| Admin Dashboard | `GET /api/admin/dashboard` | `200` | `7991.2` |
| Admin Analytics | `GET /api/admin/analytics` | `200` | `1120.3` |
| Admin Orders | `GET /api/admin/orders` | `200` | `1142.2` |
| Admin Logs | `GET /api/admin/logs` | `200` | `388.3` |
| Customer Register | `POST /api/auth/register` | `201` | `4021.6` |
| Product Listing | `GET /api/products?page=1&limit=1` | `200` | `725.9` |
| Add to Cart | `POST /api/cart/items` | `201` | `3447.5` |
| Get Cart | `GET /api/cart` | `200` | `1997.4` |
| Add to Wishlist | `POST /api/wishlist/items` | `201` | `2736.7` |
| Get Wishlist | `GET /api/wishlist` | `200` | `1956.6` |
| Customer Orders | `GET /api/orders` | `200` | `3500.4` |

---

## E. Performance Testing (`performance-tests/node-benchmark.ts`)

Executed against `http://127.0.0.1:5000` (with remote Neon PostgreSQL in `us-east-2`):

| Scenario | Endpoint | VUs | Reqs | Duration | RPS | Error % | Avg (ms) | Median (ms) | p90 (ms) | p95 (ms) | p99 (ms) | Max (ms) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `Smoke_5VU` | `/api/products?page=1&limit=12` | 5 | 25 | 6.3s | 3.97 | 0% | 1152.91 | 584.39 | 2766.19 | 3440.37 | 5810.97 | 5810.97 |
| `Categories_Cache_50VU` | `/api/categories` | 50 | 100 | 1.73s | 57.66 | 0% | 512.35 | 356.89 | 1436.4 | 1533.57 | 1688.94 | 1688.94 |
| `Products_10VU` | `/api/products?page=1&limit=12&sort=newest` | 10 | 40 | 4.71s | 8.49 | 0% | 1068.57 | 1049.27 | 1295.77 | 1411.73 | 1475.43 | 1475.43 |
| `Products_50VU` | `/api/products?page=1&limit=12&search=silk` | 50 | 50 | 5.86s | 8.53 | 0% | 4486.17 | 4511.31 | 5552.18 | 5748.32 | 5772.13 | 5772.13 |
| `Health_100VU` | `/api/health` | 100 | 100 | 2.91s | 34.41 | 0% | 1526.83 | 1581.08 | 2559.2 | 2737.7 | 2783.8 | 2783.8 |

---

## F. Product Rendering

- Product listing and pagination queries return `200 OK` with live inventory counts (`stock` verified in E2E API test).
- Frontend Vite dev server serves the React storefront at `http://localhost:5173` (`200 OK`) and production assets compile cleanly via `vite build`.
- `CLOUDINARY_CLOUD_NAME` is currently blank in `backend/.env`, so dynamic Cloudinary upload/configuration requires populating that variable before testing image uploads.

---

## G. Security Audit

- **Secrets & Environment:** Razorpay keys, JWT secrets, and SMTP credentials are read from backend environment variables and are not exposed to the frontend bundle.
- **Role-Based Access Control:** Admin routes (`/admin/*` on frontend, `/api/admin/*` on backend) are protected by authentication and `ADMIN` role checks.
- **Webhook Integrity:** Express captures `rawBody` for Razorpay webhook HMAC signature validation (`3 passed, 0 failed` in `razorpay-verification.test.ts`).
- **Dependency Audit (`npm audit --omit=dev`):** Blocked in both `backend/` and `frontend/` by the local TLS proxy (`unable to verify the first certificate`), so vulnerability counts could not be verified locally.

---

## H. Scalability Assessment

- **Bottleneck Observed:** Neon PostgreSQL is hosted remotely in `us-east-2` (`~340ms` per network round-trip from the local Windows host). Because `GET /api/products` runs `count` + `findMany` across the network and `DB_POOL_MAX=10` queues concurrent queries, `Products_50VU` reached `p95 = 5748.32ms` (exceeding the `500ms` local engineering target).
- **Caching Effectiveness:** Cached `/api/categories` reached `57.66 rps` with `median = 356.89ms` and `0%` errors under 50 VUs.
- **Recommendation:** Co-locate the backend and PostgreSQL database in the same cloud region, increase `DB_POOL_MAX` appropriately for production traffic, and add short-TTL response caching for hot `/api/products` queries.

---

## I. Final Status Classification

**Status: FUNCTIONALLY TESTED / RUNNING WITH ISSUES**

### Why Not `PRODUCTION READY` Yet
1. **Latency Target Missed (`p95 > 500ms`):** `Products_50VU` measured `p95 = 5748.32ms` due to remote Neon `us-east-2` RTT and `DB_POOL_MAX=10` queuing.
2. **SMTP Blocked Locally:** `npm run test:email` failed due to local TLS proxy (`self-signed certificate in certificate chain`).
3. **Dependency Audit & k6 Blocked Locally:** `npm audit --omit=dev` failed due to TLS proxy (`unable to verify the first certificate`), and `k6` CLI is not installed on Windows.
4. **Missing Env & Pages:** `CLOUDINARY_CLOUD_NAME` is blank in `backend/.env`, and customer profile/password-reset pages are not implemented.
