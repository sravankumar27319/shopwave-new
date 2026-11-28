import nodemailer from "nodemailer";
import prisma from "../config/prisma.js";
import { logger } from "../utils/logger.js";
import type {
  SendEmailOptions,
  OrderConfirmationEmailData,
  PaymentSuccessEmailData,
  PaymentFailureEmailData,
  PaymentPendingEmailData,
  OrderCancelledEmailData,
  RefundEmailData,
  WelcomeEmailData,
  OrderStatusEmailData,
} from "./email.types.js";
import { generateOrderConfirmationEmail } from "./templates/order-confirmation.js";
import { generatePaymentSuccessEmail } from "./templates/payment-success.js";
import { generatePaymentFailedEmail } from "./templates/payment-failed.js";
import { generatePaymentPendingEmail } from "./templates/payment-pending.js";
import { generateOrderCancelledEmail } from "./templates/order-cancelled.js";
import { generateRefundEmail } from "./templates/refund.js";
import { generateWelcomeEmail } from "./templates/welcome-verification.js";
import { generateOrderStatusEmail } from "./templates/order-status.js";

interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

class EmailService {
  private transporter: any = null;
  private isConfigured = false;


  constructor() {
    this.initTransporter();
  }

  private initTransporter() {
    const provider = process.env["EMAIL_PROVIDER"] || (process.env["SMTP_HOST"] ? "smtp" : "mock");
    const host = process.env["SMTP_HOST"];
    const port = parseInt(process.env["SMTP_PORT"] || "587", 10);
    const user = process.env["SMTP_USER"];
    const pass = process.env["SMTP_PASS"] || process.env["SMTP_PASSWORD"];
    const secure = process.env["SMTP_SECURE"] === "true" || port === 465;

    if (provider === "smtp" && host && user && pass) {
      try {
        this.transporter = nodemailer.createTransport({
          host,
          port,
          secure,
          // requireTLS ensures STARTTLS is used on port 587 (required by Gmail)
          requireTLS: !secure,
          auth: { user, pass },
        });
        this.isConfigured = true;
        logger.info("Email service initialized with SMTP transport", { host, port, secure });
      } catch (err: any) {
        logger.error("Failed to initialize SMTP transporter", { error: err.message });
        this.isConfigured = false;
      }
    } else {
      this.isConfigured = false;
      logger.warn(
        "Email service is NOT configured (EMAIL_PROVIDER=smtp requires SMTP_HOST, SMTP_USER, SMTP_PASSWORD). " +
        "Emails will NOT be sent and emailSent will be reported as false."
      );
    }
  }

  public async sendEmail(options: SendEmailOptions): Promise<EmailResult> {
    const from = options.from || process.env["EMAIL_FROM"] || "ShopWave <noreply@shopwave.com>";

    try {
      if (this.isConfigured && this.transporter) {
        const info = await this.transporter.sendMail({
          from,
          to: options.to,
          subject: options.subject,
          text: options.text,
          html: options.html,
          attachments: options.attachments,
        });

        // getTestMessageUrl returns a URL only for Ethereal accounts; null for real SMTP
        const previewUrl = nodemailer.getTestMessageUrl(info);
        logger.info("Email sent successfully via SMTP", {
          to: options.to,
          subject: options.subject,
          messageId: info.messageId,
          ...(previewUrl ? { previewUrl } : {}),
        });
        if (previewUrl) {
          console.log(`\n📬 [TEST EMAIL PREVIEW]: ${previewUrl}\n`);
        }

        return { success: true, messageId: info.messageId };
      }

      // SMTP not configured — do NOT claim success so emailSent is honest
      logger.warn("[EMAIL NOT SENT] SMTP is not configured. Set EMAIL_PROVIDER=smtp with valid credentials.", {
        to: options.to,
        subject: options.subject,
      });
      return { success: false, error: "SMTP not configured" };
    } catch (error: any) {
      logger.error("Failed to dispatch email", {
        to: options.to,
        subject: options.subject,
        error: error?.message || "Unknown email error",
      });
      return { success: false, error: error?.message || "Unknown email error" };
    }
  }

  public async sendOrderConfirmationEmail(data: OrderConfirmationEmailData): Promise<EmailResult> {
    try {
      const { subject, html, text } = generateOrderConfirmationEmail(data);
      return await this.sendEmail({
        to: data.customerEmail,
        subject,
        html,
        text,
      });
    } catch (err: any) {
      logger.error("Error generating order confirmation email", {
        orderNumber: data.orderNumber,
        error: err.message,
      });
      return { success: false, error: err.message };
    }
  }

  public async sendPaymentSuccessEmail(data: PaymentSuccessEmailData): Promise<EmailResult> {
    try {
      const { subject, html, text } = generatePaymentSuccessEmail(data);
      return await this.sendEmail({
        to: data.customerEmail,
        subject,
        html,
        text,
      });
    } catch (err: any) {
      logger.error("Error generating payment success email", {
        orderNumber: data.orderNumber,
        error: err.message,
      });
      return { success: false, error: err.message };
    }
  }

  public async sendPaymentFailureEmail(data: PaymentFailureEmailData): Promise<EmailResult> {
    try {
      const { subject, html, text } = generatePaymentFailedEmail(data);
      return await this.sendEmail({
        to: data.customerEmail,
        subject,
        html,
        text,
      });
    } catch (err: any) {
      logger.error("Error generating payment failure email", {
        orderNumber: data.orderNumber,
        error: err.message,
      });
      return { success: false, error: err.message };
    }
  }

  public async sendOrderCancellationEmail(data: OrderCancelledEmailData): Promise<EmailResult> {
    try {
      const { subject, html, text } = generateOrderCancelledEmail(data);
      return await this.sendEmail({
        to: data.customerEmail,
        subject,
        html,
        text,
      });
    } catch (err: any) {
      logger.error("Error generating order cancellation email", {
        orderNumber: data.orderNumber,
        error: err.message,
      });
      return { success: false, error: err.message };
    }
  }

  public async sendRefundEmail(data: RefundEmailData): Promise<EmailResult> {
    try {
      const { subject, html, text } = generateRefundEmail(data);
      return await this.sendEmail({
        to: data.customerEmail,
        subject,
        html,
        text,
      });
    } catch (err: any) {
      logger.error("Error generating refund email", {
        orderNumber: data.orderNumber,
        error: err.message,
      });
      return { success: false, error: err.message };
    }
  }
  public async verifyConnection(): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConfigured || !this.transporter) {
      return {
        ok: false,
        error: "SMTP is not configured. Set EMAIL_PROVIDER=smtp, SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS.",
      };
    }
    try {
      await this.transporter.verify();
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || "SMTP verification failed" };
    }
  }

  public async sendWelcomeEmail(data: WelcomeEmailData): Promise<EmailResult> {
    try {
      const { subject, html, text } = generateWelcomeEmail(data);
      return await this.sendEmail({ to: data.customerEmail, subject, html, text });
    } catch (err: any) {
      return { success: false, error: err?.message || "Failed to send welcome email" };
    }
  }

  public async sendPaymentPendingEmail(data: PaymentPendingEmailData): Promise<EmailResult> {
    try {
      const { subject, html, text } = generatePaymentPendingEmail(data);
      return await this.sendEmail({ to: data.customerEmail, subject, html, text });
    } catch (err: any) {
      return { success: false, error: err?.message || "Failed to send pending email" };
    }
  }

  public async sendOrderStatusEmail(data: OrderStatusEmailData): Promise<EmailResult> {
    try {
      const { subject, html, text } = generateOrderStatusEmail(data);
      return await this.sendEmail({ to: data.customerEmail, subject, html, text });
    } catch (err: any) {
      return { success: false, error: err?.message || "Failed to send status email" };
    }
  }

  /**
   * Reliable outbox-backed email dispatch with duplicate prevention.
   * Never throws: records SENT or FAILED in EmailNotification without affecting payment commits.
   */
  public async dispatchOrderEmailWithOutbox(
    orderId: string,
    type: string,
    recipient: string,
    sendFn: () => Promise<EmailResult>
  ): Promise<EmailResult> {
    try {
      const existing = await prisma.emailNotification.findUnique({
        where: { orderId_type: { orderId, type } },
      });

      if (existing && existing.status === "SENT") {
        logger.info("Duplicate email prevented via outbox", { orderId, type });
        return { success: true };
      }

      const record = await prisma.emailNotification.upsert({
        where: { orderId_type: { orderId, type } },
        create: {
          orderId,
          type,
          recipient,
          status: "PROCESSING",
          attemptCount: 1,
        },
        update: {
          status: "PROCESSING",
          attemptCount: { increment: 1 },
        },
      });

      const result = await sendFn();

      await prisma.emailNotification.update({
        where: { id: record.id },
        data: result.success
          ? { status: "SENT", sentAt: new Date(), lastError: null }
          : { status: "FAILED", lastError: result.error || "Delivery failed" },
      });

      return result;
    } catch (err: any) {
      logger.error("Email outbox dispatch error", {
        orderId,
        type,
        error: err?.message || String(err),
      });
      return { success: false, error: err?.message || "Outbox error" };
    }
  }
}

export const emailService = new EmailService();
export default emailService;
