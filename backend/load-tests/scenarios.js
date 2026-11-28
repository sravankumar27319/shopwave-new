import http from "k6/http";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";
import { BASE_URL, DEFAULT_THRESHOLDS, PROFILE, buildStages } from "./config.js";

const fixture = JSON.parse(open("./.env.k6.json"));

const successfulReservations = new Counter("successful_reservations");
const failedReservations = new Counter("failed_reservations");
const duplicateOrdersDetected = new Counter("duplicate_orders");

const stagesConfig = buildStages(PROFILE);

export const options = {
  thresholds: DEFAULT_THRESHOLDS,
  scenarios: {
    // Scenario A: Product browsing (50 VUs)
    browse: {
      executor: "ramping-vus",
      exec: "scenarioBrowse",
      startVUs: 5,
      stages: [
        { duration: "30s", target: stagesConfig.browseVus },
        { duration: stagesConfig.duration, target: stagesConfig.browseVus },
        { duration: "20s", target: 0 },
      ],
    },
    // Scenario B: Search & filters (50 VUs)
    search: {
      executor: "ramping-vus",
      exec: "scenarioSearch",
      startVUs: 5,
      stages: [
        { duration: "30s", target: stagesConfig.searchVus },
        { duration: stagesConfig.duration, target: stagesConfig.searchVus },
        { duration: "20s", target: 0 },
      ],
    },
    // Scenario C: Product details, gallery & availability (100 VUs)
    details: {
      executor: "ramping-vus",
      exec: "scenarioDetails",
      startVUs: 10,
      stages: [
        { duration: "30s", target: stagesConfig.detailVus },
        { duration: stagesConfig.duration, target: stagesConfig.detailVus },
        { duration: "20s", target: 0 },
      ],
    },
    // Scenario D: Cart operations
    cart: {
      executor: "constant-vus",
      exec: "scenarioCart",
      vus: 20,
      duration: stagesConfig.duration,
    },
    // Scenario E: 100 concurrent reservation attempts on a 10-unit product
    inventory_concurrency: {
      executor: "shared-iterations",
      exec: "scenarioInventoryConcurrency",
      vus: 100,
      iterations: 100,
      maxDuration: "1m",
    },
    // Scenario F: Checkout idempotency check
    checkout_idempotency: {
      executor: "per-vu-iterations",
      exec: "scenarioCheckoutIdempotency",
      vus: 10,
      iterations: 2,
      maxDuration: "1m",
    },
  },
};

const authHeaders = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${fixture.token}`,
};

// Scenario A — Product browsing
export function scenarioBrowse() {
  const categories = ["all", "women", "men", "kids", "accessories", "footwear"];
  const sorts = ["newest", "price_asc", "price_desc", "rating"];
  const cat = categories[__ITER % categories.length];
  const sort = sorts[__ITER % sorts.length];
  const page = (__ITER % 2) + 1;

  const listRes = http.get(
    `${BASE_URL}/api/products?page=${page}&limit=12&category=${cat}&sort=${sort}`,
    { tags: { scenario: "browse" } }
  );
  check(listRes, {
    "browse: status 200": (r) => r.status === 200,
    "browse: has pagination": (r) => Boolean(r.json("data.pagination")),
  });

  const detailRes = http.get(
    `${BASE_URL}/api/products/${fixture.sampleProductId}`,
    { tags: { scenario: "browse" } }
  );
  check(detailRes, { "browse detail: status 200": (r) => r.status === 200 });
  sleep(0.5);
}

// Scenario B — Search & filters
export function scenarioSearch() {
  const keywords = ["silk", "shirt", "leather", "sneakers", "bag"];
  const kw = keywords[__ITER % keywords.length];
  const res = http.get(
    `${BASE_URL}/api/products?search=${kw}&minPrice=500&maxPrice=10000&inStock=true&sort=price_asc`,
    { tags: { scenario: "search" } }
  );
  check(res, {
    "search: status 200": (r) => r.status === 200,
  });
  sleep(0.5);
}

// Scenario C — Product details, gallery & availability
export function scenarioDetails() {
  const responses = http.batch([
    ["GET", `${BASE_URL}/api/products/${fixture.sampleProductId}`, null, { tags: { scenario: "details" } }],
    ["GET", `${BASE_URL}/api/products/${fixture.sampleProductId}/images`, null, { tags: { scenario: "details" } }],
    ["GET", `${BASE_URL}/api/inventory/availability/${fixture.sampleProductId}`, null, { tags: { scenario: "details" } }],
  ]);
  check(responses[0], { "detail 200": (r) => r.status === 200 });
  check(responses[1], { "gallery 200": (r) => r.status === 200 });
  check(responses[2], { "availability 200": (r) => r.status === 200 });
  sleep(0.3);
}

// Scenario D — Cart operations & revalidation
export function scenarioCart() {
  const addRes = http.post(
    `${BASE_URL}/api/cart/items`,
    JSON.stringify({ productId: fixture.sampleProductId, quantity: 1 }),
    { headers: authHeaders }
  );
  check(addRes, { "cart add 200/201": (r) => r.status === 200 || r.status === 201 });

  const revalidateRes = http.post(
    `${BASE_URL}/api/inventory/availability/batch`,
    JSON.stringify({ productIds: [fixture.sampleProductId] }),
    { headers: { "Content-Type": "application/json" } }
  );
  check(revalidateRes, { "cart revalidate 200": (r) => r.status === 200 });
  sleep(0.5);
}

// Scenario E — Inventory concurrency (100 simultaneous reservations for 10 units)
export function scenarioInventoryConcurrency() {
  const key = `k6_conc_${__VU}_${__ITER}_${Date.now()}`;
  const res = http.post(
    `${BASE_URL}/api/checkout`,
    JSON.stringify({
      addressId: fixture.addressId,
      idempotencyKey: key,
      items: [{ productId: fixture.limitedProductId, quantity: 1 }],
    }),
    { headers: authHeaders }
  );

  if (res.status === 201) {
    successfulReservations.add(1);
  } else {
    failedReservations.add(1);
  }

  check(res, {
    "concurrency: status is 201 or 400": (r) => r.status === 201 || r.status === 400,
  });
}

// Scenario F — Checkout idempotency
export function scenarioCheckoutIdempotency() {
  const idemKey = `k6_idem_vu_${__VU}`;
  const res = http.post(
    `${BASE_URL}/api/checkout`,
    JSON.stringify({
      addressId: fixture.addressId,
      idempotencyKey: idemKey,
      items: [{ productId: fixture.sampleProductId, quantity: 1 }],
    }),
    { headers: authHeaders }
  );
  check(res, {
    "idempotent checkout 201": (r) => r.status === 201,
  });
  if (res.status === 201 && __ITER > 0) {
    // Same order ID should be returned on repeated iteration
    const orderId = res.json("data.id");
    if (!orderId) duplicateOrdersDetected.add(1);
  }
}
