import type { PaymentPendingEmailData } from "../email.types.js";

export function generatePaymentPendingEmail(data: PaymentPendingEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = `ShopWave — Payment Pending for Order #${data.orderNumber}`;
  const orderUrl =
    data.orderUrl ||
    `${process.env["CORS_ORIGIN"] || "http://localhost:5173"}/payment-pending/${encodeURIComponent(data.orderNumber)}`;

  const itemsHtml = data.items
    .map(
      (i) =>
        `<li>${escapeHtml(i.productName)} × ${i.quantity} — ₹${Number(i.subtotal).toFixed(2)}</li>`
    )
    .join("");

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; margin:0; padding:20px; color:#334155;">
  <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
    <div style="background:#b45309; padding:24px; text-align:center; color:#ffffff;">
      <h1 style="margin:0; font-size:22px;">Payment Verification Pending</h1>
    </div>
    <div style="padding:24px; font-size:14px;">
      <p>Hello <strong>${escapeHtml(data.customerName)}</strong>,</p>
      <p>Your payment for order <strong>#${escapeHtml(data.orderNumber)}</strong> (₹${data.totalAmount.toFixed(2)}) is currently pending confirmation from Razorpay. Please do not submit a duplicate payment.</p>
      <ul>${itemsHtml}</ul>
      <p style="text-align:center; margin-top:20px;">
        <a href="${escapeHtml(orderUrl)}" style="background:#1c1917; color:#ffffff; padding:12px 24px; text-decoration:none; font-size:13px; font-weight:600; border-radius:4px;">Check Payment Status</a>
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  const text = `Hello ${data.customerName},\n\nPayment for Order #${data.orderNumber} (₹${data.totalAmount.toFixed(2)}) is pending confirmation.\nCheck status: ${orderUrl}`;

  return { subject, html, text };
}

function escapeHtml(str: string): string {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
