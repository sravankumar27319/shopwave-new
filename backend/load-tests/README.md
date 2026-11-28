# ShopWave k6 Load Testing Suite

## Prerequisites
1. Install **k6** (Windows: `winget install k6.k6`, macOS: `brew install k6`).
2. Ensure PostgreSQL / Neon is reachable, migrations are applied (`npx prisma migrate deploy`), and the backend server is running locally (`npm run dev` or `npm start`).

## Scenarios Included (`scenarios.js`)
- **Scenario A (`browse`):** 50 VUs browsing categories, pagination, sorting, and product details.
- **Scenario B (`search`):** 50 VUs executing keyword search + price/stock filters + sorting.
- **Scenario C (`details`):** 100 VUs hitting product detail, Cloudinary gallery, and availability endpoints in parallel.
- **Scenario D (`cart`):** Cart item additions and batch stock revalidation.
- **Scenario E (`inventory_concurrency`):** 100 simultaneous checkout reservations on a 10-unit product (`successful_reservations` must be ≤ 10).
- **Scenario F (`checkout_idempotency`):** Repeated checkout requests sharing an `idempotencyKey`.

## Running Tests
From `backend/`:
```powershell
# Quick smoke test
./load-tests/run-all.ps1 -Profile smoke

# Gradual ramp (50/100 VUs)
./load-tests/run-all.ps1 -Profile ramp

# Sustained load (5m)
./load-tests/run-all.ps1 -Profile sustained

# Spike test
./load-tests/run-all.ps1 -Profile spike
```

Results are exported to `backend/load-tests/summary-<profile>.json`.
