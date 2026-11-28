import crypto from "crypto";
import config from "../../config/index.js";
import { AppError } from "../../utils/AppError.js";
import { logger } from "../../utils/logger.js";
import type {
  PaymentProvider,
  CreatePaymentSessionInput,
  PaymentSessionResult,
  VerifyPaymentInput,
  VerifyPaymentResult,
  RefundInput,
  RefundResult,
  WebhookParseResult,
} from "../payment.interface.js";

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";

export class RazorpayPaymentProvider implements PaymentProvider {
  public readonly name = "razorpay";

  private getCredentials(): { keyId: string; keySecret: string } {
    const keyId = process.env["RAZORPAY_KEY_ID"] || config.razorpayKeyId;
    const keySecret = process.env["RAZORPAY_KEY_SECRET"] || config.razorpayKeySecret;
    if (!keyId || !keySecret) {
      throw new AppError(
        "Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
        500
      );
    }
    return { keyId, keySecret };
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const { keyId, keySecret } = this.getCredentials();
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    let res: Response;
    try {
      res = await fetch(`${RAZORPAY_API_BASE}${path}`, {
        ...init,
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
          ...(init.headers || {}),
        },
      });
    } catch (err: any) {
      const causeCode = err?.cause?.code || err?.code || "NETWORK_ERROR";
      const causeMsg = err?.cause?.message || err?.message || "Failed to connect to Razorpay";
      logger.error("Razorpay network/TLS request failed", {
        path,
        causeCode,
        causeMsg,
      });
      throw new AppError(
        `Unable to reach Razorpay API (${causeCode}: ${causeMsg})`,
        502
      );
    }

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.description || `Razorpay API error (${res.status})`;
      throw new AppError(msg, res.status >= 500 ? 502 : 400);
    }
    return data as T;
  }

  public async createPaymentSession(
    input: CreatePaymentSessionInput
  ): Promise<PaymentSessionResult> {
    const { keyId } = this.getCredentials();
    const amountPaise = Math.round(input.amount * 100);
    if (amountPaise <= 0) {
      throw new AppError("Invalid payment amount", 400);
    }

    const rzpOrder = await this.request<{ id: string; amount: number; currency: string }>(
      "/orders",
      {
        method: "POST",
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: input.orderNumber,
          notes: {
            orderId: input.orderId,
            orderNumber: input.orderNumber,
            customerId: input.customer.id,
          },
        }),
      }
    );

    logger.info("Razorpay order created", {
      orderId: input.orderId,
      orderNumber: input.orderNumber,
      razorpayOrderId: rzpOrder.id,
      amountPaise,
    });

    return {
      provider: this.name,
      providerOrderId: rzpOrder.id,
      providerPaymentId: rzpOrder.id,
      amountPaise,
      keyId,
      expiresAt: new Date(Date.now() + config.reservationTtlMinutes * 60 * 1000).toISOString(),
      metadata: {
        orderId: input.orderId,
        orderNumber: input.orderNumber,
      },
    };
  }

  public async verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const { keySecret } = this.getCredentials();

    const rzpOrderId = input.providerOrderId || "";
    const rzpPaymentId = input.providerPaymentId || "";
    const signature = input.signature || "";

    if (!rzpOrderId || !rzpPaymentId || !signature) {
      return {
        success: false,
        providerPaymentId: rzpPaymentId,
        providerOrderId: rzpOrderId,
        status: "FAILED",
        amount: 0,
        error: "Missing Razorpay payment verification parameters",
      };
    }

    // 1. Official HMAC-SHA256 signature verification
    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest("hex");

    const isSignatureValid =
      signature.length === expectedSignature.length &&
      crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));

    if (!isSignatureValid) {
      logger.warn("Razorpay signature verification failed", {
        orderId: input.orderId,
        rzpOrderId,
        rzpPaymentId,
      });
      return {
        success: false,
        providerPaymentId: rzpPaymentId,
        providerOrderId: rzpOrderId,
        status: "FAILED",
        amount: 0,
        error: "Invalid Razorpay payment signature",
      };
    }

    // 2. Fetch authoritative payment record from Razorpay REST API
    const payment = await this.request<{
      id: string;
      order_id: string;
      amount: number;
      currency: string;
      status: string;
      method?: string;
      error_description?: string;
    }>(`/payments/${encodeURIComponent(rzpPaymentId)}`, { method: "GET" });

    if (payment.order_id !== rzpOrderId) {
      return {
        success: false,
        providerPaymentId: rzpPaymentId,
        providerOrderId: rzpOrderId,
        status: "FAILED",
        amount: 0,
        error: "Payment does not belong to the expected Razorpay order",
      };
    }

    if (payment.currency !== "INR") {
      return {
        success: false,
        providerPaymentId: rzpPaymentId,
        providerOrderId: rzpOrderId,
        status: "FAILED",
        amount: 0,
        error: `Unexpected payment currency: ${payment.currency}`,
      };
    }

    const amountInr = Number(payment.amount) / 100;

    if (payment.status === "captured") {
      return {
        success: true,
        providerPaymentId: rzpPaymentId,
        providerOrderId: rzpOrderId,
        status: "SUCCESS",
        amount: amountInr,
        method: payment.method,
        signature,
      };
    }

    if (payment.status === "authorized" || payment.status === "created") {
      return {
        success: false,
        providerPaymentId: rzpPaymentId,
        providerOrderId: rzpOrderId,
        status: "PENDING",
        amount: amountInr,
        method: payment.method,
        signature,
        error: "Payment is authorized and awaiting capture",
      };
    }

    return {
      success: false,
      providerPaymentId: rzpPaymentId,
      providerOrderId: rzpOrderId,
      status: "FAILED",
      amount: amountInr,
      method: payment.method,
      error: payment.error_description || `Payment status: ${payment.status}`,
    };
  }

  public async processRefund(input: RefundInput): Promise<RefundResult> {
    const amountPaise = Math.round(input.amount * 100);

    try {
      const refund = await this.request<{ id: string; amount?: number }>(
        `/payments/${encodeURIComponent(input.providerPaymentId)}/refund`,
        {
          method: "POST",
          body: JSON.stringify({
            amount: amountPaise,
            notes: input.reason ? { reason: input.reason } : {},
          }),
        }
      );

      return {
        success: true,
        refundId: refund.id,
        amount: Number(refund.amount ?? amountPaise) / 100,
        status: "REFUNDED",
      };
    } catch (err: any) {
      logger.error("Razorpay refund failed", {
        paymentId: input.paymentId,
        providerPaymentId: input.providerPaymentId,
        error: err?.message,
      });
      return {
        success: false,
        refundId: "",
        amount: input.amount,
        status: "FAILED",
        error: err?.message || "Razorpay refund failed",
      };
    }
  }

  public verifyWebhookSignature(
    rawBody: string | Buffer,
    signature: string,
    secret: string
  ): boolean {
    const webhookSecret =
      secret || process.env["RAZORPAY_WEBHOOK_SECRET"] || config.razorpayWebhookSecret;
    if (!signature || !webhookSecret) return false;

    const payload = typeof rawBody === "string" ? rawBody : rawBody.toString("utf8");
    const expected = crypto
      .createHmac("sha256", webhookSecret)
      .update(payload)
      .digest("hex");

    try {
      return (
        signature.length === expected.length &&
        crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
      );
    } catch {
      return false;
    }
  }

  public parseWebhookEvent(body: any): WebhookParseResult {
    const event = body?.event || "";
    const paymentEntity = body?.payload?.payment?.entity;
    const orderEntity = body?.payload?.order?.entity;
    const refundEntity = body?.payload?.refund?.entity;

    let eventType: WebhookParseResult["eventType"] = "unknown";
    if (event === "payment.captured" || event === "order.paid") {
      eventType = "payment.succeeded";
    } else if (event === "payment.failed") {
      eventType = "payment.failed";
    } else if (event === "refund.processed") {
      eventType = "refund.processed";
    }

    const notes = paymentEntity?.notes || orderEntity?.notes || {};
    const providerOrderId = paymentEntity?.order_id || orderEntity?.id || "";
    const providerPaymentId = paymentEntity?.id || refundEntity?.payment_id || "";
    const amountPaise =
      paymentEntity?.amount || orderEntity?.amount_paid || refundEntity?.amount || 0;

    return {
      eventType,
      orderId: notes.orderId || notes.orderNumber || providerOrderId || "",
      providerOrderId,
      providerPaymentId,
      amount: Number(amountPaise) / 100,
      method: paymentEntity?.method,
      reason: paymentEntity?.error_description || paymentEntity?.error_reason,
      metadata: notes,
    };
  }
}

export const razorpayPaymentProvider = new RazorpayPaymentProvider();
