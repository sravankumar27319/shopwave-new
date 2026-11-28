import "dotenv/config";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import prisma from "../config/prisma.js";

async function ensureAdmin() {
  const existing = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    select: { id: true, email: true, name: true },
  });

  if (existing) {
    console.log("EXISTING_ADMIN=" + JSON.stringify(existing));
    return;
  }

  const temporaryPassword = "Admin!" + crypto.randomBytes(6).toString("hex");
  const passwordHash = await bcrypt.hash(temporaryPassword, 10);

  const created = await prisma.user.create({
    data: {
      name: "ShopWave Admin",
      email: "admin@shopwave.local",
      passwordHash,
      role: "ADMIN",
      emailVerified: true,
    },
  });

  console.log(
    "CREATED_ADMIN=" +
      JSON.stringify({ email: created.email, temporaryPassword })
  );
}

ensureAdmin()
  .catch((err) => {
    console.error("Failed to ensure admin:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
