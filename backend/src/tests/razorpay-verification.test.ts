import crypto from "crypto";
import assert from "node:assert/strict";
import { razorpayPaymentProvider } from "../payments/providers/razorpay.provider.js";

async function runRazorpayTests() {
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

  await test("verifyWebhookSignature accepts valid HMAC-SHA256 on exact rawBody", async () => {
    const secret = "rzp_webhook_test_secret";
    const rawBody = Buffer.from(
      JSON.stringify({
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_test_123",
              order_id: "order_test_123",
              amount: 249900,
              method: "upi",
              notes: { orderId: "ord_sw_1" },
            },
          },
        },
      })
    );
    const sig = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    assert.equal(razorpayPaymentProvider.verifyWebhookSignature(rawBody, sig, secret), true);
    assert.equal(
      razorpayPaymentProvider.verifyWebhookSignature(rawBody, "wrong_sig", secret),
      false
    );
  });

  await test("parseWebhookEvent normalizes payment.captured, payment.failed, refund.processed", async () => {
    const captured = razorpayPaymentProvider.parseWebhookEvent({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_1",
            order_id: "order_1",
            amount: 150050,
            method: "card",
            notes: { orderId: "sw_1" },
          },
        },
      },
    });
    assert.equal(captured.eventType, "payment.succeeded");
    assert.equal(captured.orderId, "sw_1");
    assert.equal(captured.providerOrderId, "order_1");
    assert.equal(captured.providerPaymentId, "pay_1");
    assert.equal(captured.amount, 1500.5);
    assert.equal(captured.method, "card");

    const failedEv = razorpayPaymentProvider.parseWebhookEvent({
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: "pay_2",
            order_id: "order_2",
            amount: 50000,
            error_description: "Insufficient funds",
            notes: { orderId: "sw_2" },
          },
        },
      },
    });
    assert.equal(failedEv.eventType, "payment.failed");
    assert.equal(failedEv.reason, "Insufficient funds");

    const refunded = razorpayPaymentProvider.parseWebhookEvent({
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_1",
            payment_id: "pay_1",
            amount: 150050,
          },
        },
      },
    });
    assert.equal(refunded.eventType, "refund.processed");
    assert.equal(refunded.providerPaymentId, "pay_1");
  });

  await test("verifyPayment rejects invalid signature without calling Razorpay API", async () => {
    process.env["RAZORPAY_KEY_ID"] = "rzp_test_dummy";
    process.env["RAZORPAY_KEY_SECRET"] = "secret_dummy";
    const res = await razorpayPaymentProvider.verifyPayment({
      orderId: "sw_1",
      providerOrderId: "order_1",
      providerPaymentId: "pay_1",
      signature: "0000000000000000000000000000000000000000000000000000000000000000",
    });
    assert.equal(res.success, false);
    assert.equal(res.status, "FAILED");
  });

  console.log(`\nRazorpay Unit Tests: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runRazorpayTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
