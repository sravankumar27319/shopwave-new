import "dotenv/config";

export const config = {
  port: process.env["PORT"] ? parseInt(process.env["PORT"], 10) : 5000,
  nodeEnv: process.env["NODE_ENV"] ?? "development",
  corsOrigin: process.env["CORS_ORIGIN"] ?? "http://localhost:5173",

  // JWT
  jwtAccessSecret: process.env["JWT_ACCESS_SECRET"] ?? "shopwave-access-secret-change-me",
  jwtRefreshSecret: process.env["JWT_REFRESH_SECRET"] ?? "shopwave-refresh-secret-change-me",
  accessTokenExpiresIn: process.env["ACCESS_TOKEN_EXPIRES_IN"] ?? "15m",
  refreshTokenExpiresIn: process.env["REFRESH_TOKEN_EXPIRES_IN"] ?? "7d",

  // Refresh token cookie max age (7 days in ms)
  refreshCookieMaxAge: 7 * 24 * 60 * 60 * 1000,

  // Payments
  paymentProvider: process.env["PAYMENT_PROVIDER"] ?? "mock",
  paymentWebhookSecret: process.env["PAYMENT_WEBHOOK_SECRET"] ?? "shopwave-mock-secret-key",
  paymentMockSecret: process.env["PAYMENT_MOCK_SECRET"] ?? "shopwave-mock-secret-key",
  razorpayKeyId: process.env["RAZORPAY_KEY_ID"] ?? "",
  razorpayKeySecret: process.env["RAZORPAY_KEY_SECRET"] ?? "",
  razorpayWebhookSecret: process.env["RAZORPAY_WEBHOOK_SECRET"] ?? "",

  // Email
  emailProvider: process.env["EMAIL_PROVIDER"] ?? "mock",
  emailFrom: process.env["EMAIL_FROM"] ?? "ShopWave <noreply@shopwave.com>",
  smtpHost: process.env["SMTP_HOST"],
  smtpPort: process.env["SMTP_PORT"] ? parseInt(process.env["SMTP_PORT"], 10) : 587,
  smtpUser: process.env["SMTP_USER"],
  smtpPassword: process.env["SMTP_PASSWORD"],
  smtpSecure: process.env["SMTP_SECURE"] === "true",

  // Cloudinary
  cloudinaryCloudName: process.env["CLOUDINARY_CLOUD_NAME"] ?? "",
  cloudinaryApiKey: process.env["CLOUDINARY_API_KEY"] ?? "",
  cloudinaryApiSecret: process.env["CLOUDINARY_API_SECRET"] ?? "",

  // Inventory & Reservations
  lowStockThresholdDefault: process.env["LOW_STOCK_THRESHOLD_DEFAULT"]
    ? parseInt(process.env["LOW_STOCK_THRESHOLD_DEFAULT"], 10)
    : 5,
  limitedStockThresholdDefault: process.env["LIMITED_STOCK_THRESHOLD_DEFAULT"]
    ? parseInt(process.env["LIMITED_STOCK_THRESHOLD_DEFAULT"], 10)
    : 10,
  reservationTtlMinutes: process.env["RESERVATION_TTL_MINUTES"]
    ? parseInt(process.env["RESERVATION_TTL_MINUTES"], 10)
    : 15,
};

if (config.nodeEnv === "production") {
  if (
    !process.env["JWT_ACCESS_SECRET"] ||
    config.jwtAccessSecret === "shopwave-access-secret-change-me"
  ) {
    throw new Error("JWT_ACCESS_SECRET must be set to a secure value in production");
  }
  if (
    !process.env["JWT_REFRESH_SECRET"] ||
    config.jwtRefreshSecret === "shopwave-refresh-secret-change-me"
  ) {
    throw new Error("JWT_REFRESH_SECRET must be set to a secure value in production");
  }
}

export default config;
