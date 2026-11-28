import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:5000";

export const options = {
  vus: 5,
  duration: "30s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
  },
};

export default function () {
  const health = http.get(`${BASE_URL}/api/health`);
  check(health, { "health 200": (r) => r.status === 200 });

  const products = http.get(`${BASE_URL}/api/products?page=1&limit=12`);
  check(products, { "products 200": (r) => r.status === 200 });

  const categories = http.get(`${BASE_URL}/api/categories`);
  check(categories, { "categories 200": (r) => r.status === 200 });

  sleep(1);
}
