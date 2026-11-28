import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:5000";

export const options = {
  stages: [
    { duration: "30s", target: 10 },
    { duration: "1m", target: 50 },
    { duration: "1m", target: 100 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/api/products?page=1&limit=12&sort=newest`);
  check(res, { "products 200": (r) => r.status === 200 });

  const search = http.get(`${BASE_URL}/api/products?search=silk&minPrice=500`);
  check(search, { "search 200": (r) => r.status === 200 });

  const cats = http.get(`${BASE_URL}/api/categories`);
  check(cats, { "categories 200": (r) => r.status === 200 });

  sleep(0.5);
}
