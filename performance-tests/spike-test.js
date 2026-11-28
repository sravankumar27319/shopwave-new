import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:5000";

export const options = {
  stages: [
    { duration: "15s", target: 10 },
    { duration: "10s", target: 250 },
    { duration: "30s", target: 250 },
    { duration: "10s", target: 10 },
    { duration: "20s", target: 0 },
  ],
};

export default function () {
  const res = http.get(`${BASE_URL}/api/products?page=1&limit=12`);
  check(res, { "status 200 or 429": (r) => r.status === 200 || r.status === 429 });
  sleep(0.2);
}
