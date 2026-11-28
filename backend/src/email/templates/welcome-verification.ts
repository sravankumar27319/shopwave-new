import type { WelcomeEmailData } from "../email.types.js";

export function generateWelcomeEmail(data: WelcomeEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = "Welcome to ShopWave — Your Account is Ready";
  const storeUrl = process.env["CORS_ORIGIN"] || "http://localhost:5173";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; margin:0; padding:20px; color:#334155;">
  <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
    <div style="background:#1c1917; padding:24px; text-align:center; color:#ffffff;">
      <h1 style="margin:0; font-size:24px;">ShopWave</h1>
    </div>
    <div style="padding:24px;">
      <p style="font-size:15px;">Hello <strong>${escapeHtml(data.customerName)}</strong>,</p>
      <p style="font-size:14px;">Welcome to ShopWave! Your account (<strong>${escapeHtml(data.customerEmail)}</strong>) has been created.</p>
      ${
        data.verificationUrl
          ? `<p style="text-align:center; margin:24px 0;"><a href="${escapeHtml(data.verificationUrl)}" style="background:#1c1917; color:#ffffff; padding:12px 24px; text-decoration:none; font-size:13px; font-weight:600; border-radius:4px;">Verify Email Address</a></p>`
          : ""
      }
      <p style="text-align:center; margin:20px 0;">
        <a href="${escapeHtml(storeUrl)}/products" style="background:#d97706; color:#ffffff; padding:12px 24px; text-decoration:none; font-size:13px; font-weight:600; border-radius:4px;">Explore Collection</a>
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  const text = `Hello ${data.customerName},\n\nWelcome to ShopWave! Your account (${data.customerEmail}) is ready.\nExplore: ${storeUrl}/products`;

  return { subject, html, text };
}

function escapeHtml(str: string): string {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
