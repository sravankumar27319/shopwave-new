# ShopWave Performance & k6 Load Testing

## Official k6 Installation
- Windows: `winget install k6.k6`
- macOS: `brew install k6`

## Test Scripts
- `smoke-test.js` — 5 VUs for 30s verifying `/api/health`, `/api/products`, `/api/categories`
- `load-test.js` — Progressive ramp 10 → 50 → 100 VUs
- `stress-test.js` — Heavy ramp 100 → 250 → 500 VUs
- `spike-test.js` — Sudden spike 10 → 250 VUs and recovery

## Running k6
```bash
k6 run performance-tests/smoke-test.js
k6 run performance-tests/load-test.js
k6 run performance-tests/stress-test.js
k6 run performance-tests/spike-test.js
```

For full e-commerce scenarios (cart, inventory 100-VU race test, checkout idempotency), also see `backend/load-tests/scenarios.js`.
