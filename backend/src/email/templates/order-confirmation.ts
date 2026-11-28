import type { OrderConfirmationEmailData } from "../email.types.js";

function formatInr(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateOrderConfirmationEmail(data: OrderConfirmationEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const formattedDate = new Date(data.orderDate).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const trackingUrl =
    data.trackingUrl ||
    `${process.env["CORS_ORIGIN"] || "http://localhost:5173"}/orders/${encodeURIComponent(data.orderNumber)}`;

  const itemsHtml = data.items
    .map(
      (item) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #1e293b;">
        <div style="display: flex; align-items: center; gap: 10px;">
          ${
            item.imageUrl
              ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.productName)}" width="44" height="52" style="object-fit: cover; border-radius: 4px; border: 1px solid #e2e8f0; margin-right: 10px;" />`
              : ""
          }
          <div>
            <strong>${escapeHtml(item.productName)}</strong>
            ${item.sku ? `<div style="font-size: 11px; color: #64748b;">SKU: ${escapeHtml(item.sku)}</div>` : ""}
          </div>
        </div>
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; text-align: center; font-size: 14px; color: #64748b;">
        ${item.quantity}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; text-align: right; font-size: 14px; color: #64748b;">
        ${formatInr(item.unitPrice)}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; text-align: right; font-size: 14px; font-weight: 600; color: #0f172a;">
        ${formatInr(item.subtotal)}
      </td>
    </tr>
  `
    )
    .join("");

  const itemsText = data.items
    .map(
      (item) =>
        `- ${item.productName} x ${item.quantity} @ ${formatInr(item.unitPrice)} = ${formatInr(item.subtotal)}`
    )
    .join("\n");

  const address = data.address;
  const addressLine2 = address.addressLine2 ? `${address.addressLine2}, ` : "";
  const addressFormatted = `${address.fullName}\n${address.addressLine1}\n${addressLine2}${address.city}, ${address.state} ${address.postalCode}\n${address.country}`;

  const subject = `ShopWave Order Confirmed — Order #${data.orderNumber}`;
  const discountAmount = Number(data.discountAmount ?? 0);

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; color: #334155; }
    .wrapper { max-width: 600px; margin: 20px auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e2e8f0; }
    .header { background-color: #1c1917; padding: 28px; text-align: center; color: #ffffff; }
    .header h1 { margin: 0; font-size: 26px; font-weight: 700; letter-spacing: 0.5px; }
    .header p { margin: 6px 0 0; font-size: 14px; color: #d6d3d1; }
    .content { padding: 24px; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 4px; font-size: 11px; font-weight: 700; background-color: #dcfce7; color: #15803d; }
    .summary-card { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin: 16px 0; font-size: 13px; }
    .table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    .btn { display: inline-block; background-color: #1c1917; color: #ffffff; text-decoration: none; padding: 12px 24px; font-size: 13px; font-weight: 600; border-radius: 4px; margin-top: 16px; }
    .footer { text-align: center; padding: 20px; font-size: 12px; color: #94a3b8; background-color: #f8fafc; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>ShopWave</h1>
      <p>Payment Receipt &amp; Order Confirmation</p>
    </div>
    <div class="content">
      <p style="font-size: 15px;">Hello <strong>${escapeHtml(data.customerName)}</strong>,</p>
      <p style="font-size: 14px;">Thank you for your purchase. Your payment has been verified and order <strong>#${escapeHtml(data.orderNumber)}</strong> is confirmed.</p>

      <div class="summary-card">
        <table style="width: 100%; font-size: 13px;">
          <tr><td style="padding: 4px 0; color: #64748b;">Order Number:</td><td style="text-align: right; font-weight: 700;">#${escapeHtml(data.orderNumber)}</td></tr>
          <tr><td style="padding: 4px 0; color: #64748b;">Order Date:</td><td style="text-align: right;">${formattedDate}</td></tr>
          <tr><td style="padding: 4px 0; color: #64748b;">Payment Status:</td><td style="text-align: right;"><span class="badge">${escapeHtml(data.paymentStatus)}</span></td></tr>
          ${
            data.providerPaymentId
              ? `<tr><td style="padding: 4px 0; color: #64748b;">Razorpay Payment ID:</td><td style="text-align: right; font-family: monospace;">${escapeHtml(data.providerPaymentId)}</td></tr>`
              : ""
          }
          ${
            data.paymentMethod
              ? `<tr><td style="padding: 4px 0; color: #64748b;">Payment Method:</td><td style="text-align: right; text-transform: uppercase;">${escapeHtml(data.paymentMethod)}</td></tr>`
              : ""
          }
          <tr><td style="padding: 4px 0; color: #64748b;">Order Status:</td><td style="text-align: right; font-weight: 600;">${escapeHtml(data.orderStatus)}</td></tr>
        </table>
      </div>

      <h3 style="margin-top: 20px; font-size: 15px; color: #0f172a;">Items Purchased</h3>
      <table class="table">
        <thead>
          <tr style="background-color: #f8fafc;">
            <th style="padding: 10px; text-align: left; font-size: 11px; color: #64748b; text-transform: uppercase;">Product</th>
            <th style="padding: 10px; text-align: center; font-size: 11px; color: #64748b; text-transform: uppercase;">Qty</th>
            <th style="padding: 10px; text-align: right; font-size: 11px; color: #64748b; text-transform: uppercase;">Price</th>
            <th style="padding: 10px; text-align: right; font-size: 11px; color: #64748b; text-transform: uppercase;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <div style="margin-top: 16px; padding: 16px; background-color: #f8fafc; border-radius: 6px;">
        <table style="width: 100%; font-size: 13px;">
          <tr><td style="padding: 4px 0; color: #64748b;">Subtotal:</td><td style="text-align: right;">${formatInr(data.subtotal)}</td></tr>
          ${
            discountAmount > 0
              ? `<tr><td style="padding: 4px 0; color: #15803d;">Discount${data.discountCode ? ` (${escapeHtml(data.discountCode)})` : ""}:</td><td style="text-align: right; color: #15803d;">-${formatInr(discountAmount)}</td></tr>`
              : ""
          }
          <tr><td style="padding: 4px 0; color: #64748b;">Shipping:</td><td style="text-align: right;">${data.shippingAmount === 0 ? "Free" : formatInr(data.shippingAmount)}</td></tr>
          <tr><td style="padding: 4px 0; color: #64748b;">Tax (5%):</td><td style="text-align: right;">${formatInr(data.taxAmount)}</td></tr>
          <tr><td style="padding: 10px 0 0; border-top: 1px solid #cbd5e1; font-weight: 700; font-size: 16px;">Total Paid (INR):</td><td style="padding: 10px 0 0; border-top: 1px solid #cbd5e1; text-align: right; font-weight: 700; font-size: 16px;">${formatInr(data.totalAmount)}</td></tr>
        </table>
      </div>

      <div style="margin-top: 20px; font-size: 13px;">
        <h4 style="margin: 0 0 6px; color: #0f172a;">Shipping Address</h4>
        <p style="margin: 0; color: #475569; white-space: pre-line;">${escapeHtml(addressFormatted)}</p>
      </div>

      <div style="text-align: center;">
        <a href="${escapeHtml(trackingUrl)}" class="btn">Track Your Order</a>
      </div>
    </div>
    <div class="footer">
      <p>&copy; ${new Date().getFullYear()} ShopWave. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
SHOPWAVE — ORDER CONFIRMED #${data.orderNumber}
Date: ${formattedDate}
Payment Status: ${data.paymentStatus}
${data.providerPaymentId ? `Razorpay Payment ID: ${data.providerPaymentId}` : ""}

Items:
${itemsText}

Subtotal: ${formatInr(data.subtotal)}
${discountAmount > 0 ? `Discount: -${formatInr(discountAmount)}` : ""}
Shipping: ${data.shippingAmount === 0 ? "Free" : formatInr(data.shippingAmount)}
Tax: ${formatInr(data.taxAmount)}
Total Paid: ${formatInr(data.totalAmount)}

Shipping Address:
${addressFormatted}

Track Order: ${trackingUrl}
  `.trim();

  return { subject, html, text };
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
