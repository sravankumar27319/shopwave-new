import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import app from "../app.js";
import { generateAccessToken } from "../utils/tokenUtils.js";

async function runApiSmokeTests() {
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`[FAIL] ${name}: ${err?.message || err}`);
      failed++;
    }
  }

  const customerToken = generateAccessToken({
    sub: "test-cust-1",
    email: "cust@shopwave.test",
    role: "CUSTOMER",
  });

  try {
    await test("404 Not Found returns JSON error + X-Request-Id", async () => {
      const res = await fetch(`${baseUrl}/api/nonexistent-endpoint`);
      assert.equal(res.status, 404);
      assert.ok(res.headers.get("x-request-id"));
      const body = await res.json();
      assert.equal(body.success, false);
    });

    await test("GET /api/products rejects invalid limit > 48 with 400", async () => {
      const res = await fetch(`${baseUrl}/api/products?limit=999`);
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.success, false);
    });

    await test("POST /api/checkout without token returns 401", async () => {
      const res = await fetch(`${baseUrl}/api/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addressId: "addr1" }),
      });
      assert.equal(res.status, 401);
    });

    await test("GET /api/admin/dashboard without token returns 401", async () => {
      const res = await fetch(`${baseUrl}/api/admin/dashboard`);
      assert.equal(res.status, 401);
    });

    await test("GET /api/admin/dashboard with CUSTOMER token returns 403", async () => {
      const res = await fetch(`${baseUrl}/api/admin/dashboard`, {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      assert.equal(res.status, 403);
    });

    await test("POST /api/products/:id/images with CUSTOMER token returns 403", async () => {
      const res = await fetch(`${baseUrl}/api/products/prod1/images`, {
        method: "POST",
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      assert.equal(res.status, 403);
    });

    await test("POST /api/inventory/availability/batch rejects empty array with 400", async () => {
      const res = await fetch(`${baseUrl}/api/inventory/availability/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: [] }),
      });
      assert.equal(res.status, 400);
    });

    await test("POST /api/payments/webhook rejects invalid signature with 400", async () => {
      const res = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-signature": "invalid_sig",
        },
        body: JSON.stringify({ event: "payment.succeeded", orderId: "ord1" }),
      });
      assert.equal(res.status, 400);
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log(`\nAPI Smoke Tests: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runApiSmokeTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
