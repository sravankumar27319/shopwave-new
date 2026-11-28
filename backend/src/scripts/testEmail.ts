import "dotenv/config";
import emailService from "../email/email.service.js";

async function runEmailTest() {
  const to = process.env["TEST_EMAIL_TO"] || process.env["SMTP_USER"];
  console.log("Checking SMTP connection...");
  const conn = await emailService.verifyConnection();
  if (!conn.ok) {
    console.error("SMTP connection failed:", conn.error);
    process.exit(1);
  }
  console.log("SMTP connection verified successfully!");

  if (!to) {
    console.error("Set SMTP_USER (or TEST_EMAIL_TO) in backend/.env to send a test email.");
    process.exit(1);
  }

  console.log(`Sending test payment receipt email to ${to}...`);
  const res = await emailService.sendOrderConfirmationEmail({
    customerName: "ShopWave Test Customer",
    customerEmail: to,
    orderNumber: "ORD-TEST-1001",
    orderDate: new Date(),
    items: [
      {
        productName: "Silk Drape Midi Dress",
        sku: "SKU-W-001",
        imageUrl: "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=200&q=80",
        quantity: 2,
        unitPrice: 4299,
        subtotal: 8598,
      },
    ],
    subtotal: 8598,
    discountAmount: 859.8,
    discountCode: "WAVE10",
    shippingAmount: 0,
    taxAmount: 386.91,
    totalAmount: 8125.11,
    address: {
      fullName: "ShopWave Test Customer",
      addressLine1: "123 MG Road",
      city: "Bengaluru",
      state: "KA",
      postalCode: "560001",
      country: "India",
    },
    paymentStatus: "SUCCESS",
    orderStatus: "CONFIRMED",
    providerPaymentId: "pay_test_rzp_123456",
    paymentMethod: "upi",
  });

  if (!res.success) {
    console.error("Test email delivery failed:", res.error);
    process.exit(1);
  }

  console.log("Test email accepted by SMTP! Message ID:", res.messageId);
}

runEmailTest().catch((err) => {
  console.error(err);
  process.exit(1);
});
