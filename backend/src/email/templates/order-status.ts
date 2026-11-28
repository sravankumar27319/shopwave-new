import type { OrderStatusEmailData } from "../email.types.js";

export function generateOrderStatusEmail(data: OrderStatusEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const statusLabel = data.newStatus.replace(/_/g, " ");
  const subject = `ShopWave — Order #${data.orderNumber} is ${statusLabel}`;
  const orderUrl =
    data.orderUrl ||
    `${process.env["CORS_ORIGIN"] || "http://localhost:5173"}/orders/${encodeURIComponent(data.orderNumber)}`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; margin:0; padding:20px; color:#334155;">
  <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
    <div style="background:#1c1917; padding:24px; text-align:center; color:#ffffff;">
      <h1 style="margin:0; font-size:22px;">Order Status Update</h1>
    </div>
    <div style="padding:24px; font-size:14px;">
      <p>Hello <strong>${escapeHtml(data.customerName)}</strong>,</p>
      <p>Your order <strong>#${escapeHtml(data.orderNumber)}</strong> status has been updated to <strong>${escapeHtml(statusLabel)}</strong>.</p>
      ${
        data.trackingNumber
          ? `<div style="background:#f8fafc; border:1px solid #e2e8f0; padding:12px; border-radius:6px; margin:16px 0;">
               <strong>Carrier:</strong> ${escapeHtml(data.carrier || "Standard")}<br/>
               <strong>Tracking Number:</strong> <span style="font-family:monospace;">${escapeHtml(data.trackingNumber)}</span>
             </div>`
          : ""
      }
      <p style="text-align:center; margin-top:20px;">
        <a href="${escapeHtml(orderUrl)}" style="background:#1c1917; color:#ffffff; padding:12px 24px; text-decoration:none; font-size:13px; font-weight:600; border-radius:4px;">View Order Details</a>
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  const text = `Hello ${data.customerName},\n\nOrder #${data.orderNumber} status is now ${statusLabel}.\n${data.trackingNumber ? `Tracking: ${data.carrier || ""} ${data.trackingNumber}\n` : ""}View order: ${orderUrl}`;

  return { subject, html, text };
}

function escapeHtml(str: string): string {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
