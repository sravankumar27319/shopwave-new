import "dotenv/config";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import prisma from "../src/config/prisma.js";
import { generateAccessToken } from "../src/utils/tokenUtils.js";

/**
 * Prepares deterministic test data (customer, address, 10-unit limited product)
 * and writes `load-tests/.env.k6.json` for k6 scenarios.
 */
async function setupLoadTest() {
  const email = "loadtest@shopwave.test";
  const passwordHash = await bcrypt.hash("LoadTest@123", 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, isSuspended: false },
    create: {
      name: "Load Test Customer",
      email,
      passwordHash,
      role: "CUSTOMER",
      emailVerified: true,
    },
  });

  let address = await prisma.address.findFirst({ where: { userId: user.id } });
  if (!address) {
    address = await prisma.address.create({
      data: {
        userId: user.id,
        fullName: "Load Test Customer",
        phone: "+15550009999",
        addressLine1: "100 Benchmark Ave",
        city: "Austin",
        state: "TX",
        postalCode: "78701",
        country: "USA",
        isDefault: true,
      },
    });
  }

  const category = await prisma.category.upsert({
    where: { slug: "women" },
    update: {},
    create: { name: "Women", slug: "women" },
  });

  const limitedSku = "SKU-LOADTEST-10";
  const limitedProduct = await prisma.product.upsert({
    where: { sku: limitedSku },
    update: { stock: 10, isActive: true },
    create: {
      categoryId: category.id,
      name: "Load Test Limited Edition Jacket",
      slug: "load-test-limited-edition-jacket",
      price: 2499,
      originalPrice: 3499,
      rating: 4.8,
      stock: 10,
      sku: limitedSku,
      isActive: true,
    },
  });

  await prisma.inventory.upsert({
    where: { productId: limitedProduct.id },
    update: { totalStock: 10, reservedStock: 0, soldStock: 0 },
    create: {
      productId: limitedProduct.id,
      sku: limitedSku,
      totalStock: 10,
      reservedStock: 0,
      soldStock: 0,
      lowStockThreshold: 3,
    },
  });

  const sampleProduct = await prisma.product.findFirst({
    where: { isActive: true, sku: { not: limitedSku } },
    select: { id: true, slug: true },
  });

  const token = generateAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  const payload = {
    userId: user.id,
    addressId: address.id,
    token,
    limitedProductId: limitedProduct.id,
    sampleProductId: sampleProduct?.id ?? limitedProduct.id,
  };

  const outPath = path.join(process.cwd(), "load-tests", ".env.k6.json");
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log("Load test fixture ready:", outPath);
}

setupLoadTest()
  .catch((err) => {
    console.error("Load test setup failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
