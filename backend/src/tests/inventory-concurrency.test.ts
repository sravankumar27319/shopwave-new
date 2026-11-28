import assert from "node:assert/strict";
import prisma from "../config/prisma.js";
import { createOrder } from "../services/orderService.js";
import { verifyPayment, failPayment } from "../payments/payment.service.js";
import {
  adjustAdminInventory,
  computeAvailableStock,
  getInventoryMovements,
  releaseExpiredReservations,
} from "../services/inventoryService.js";

async function runInventoryConcurrencyTests() {
  console.log("\n=======================================================");
  console.log("SHOPWAVE — INVENTORY & CONCURRENCY CONTROL TESTS");
  console.log("=======================================================\n");

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`[FAIL] ${name}`);
      console.error(`       Error: ${err?.message || err}`);
      failed++;
    }
  }

  const ts = Date.now();
  const user = await prisma.user.create({
    data: {
      name: "Concurrency Tester",
      email: `conc_${ts}@shopwave.test`,
      passwordHash: "hash",
      role: "CUSTOMER",
    },
  });

  const admin = await prisma.user.create({
    data: {
      name: "Inventory Admin",
      email: `inv_admin_${ts}@shopwave.test`,
      passwordHash: "hash",
      role: "ADMIN",
    },
  });

  const address = await prisma.address.create({
    data: {
      userId: user.id,
      fullName: "Concurrency Tester",
      phone: "+15550001111",
      addressLine1: "100 Test Way",
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "USA",
      isDefault: true,
    },
  });

  const category = await prisma.category.upsert({
    where: { slug: "test-concurrency" },
    create: {
      name: "Test Concurrency",
      slug: "test-concurrency",
    },
    update: {},
  });

  const limitedProduct = await prisma.product.create({
    data: {
      categoryId: category.id,
      name: `Limited Drop ${ts}`,
      slug: `limited-drop-${ts}`,
      price: 1999,
      originalPrice: 2499,
      rating: 4.8,
      stock: 10,
      sku: `SKU-CONC-${ts}`,
      isActive: true,
      inventory: {
        create: {
          sku: `SKU-CONC-${ts}`,
          totalStock: 10,
          reservedStock: 0,
          soldStock: 0,
          lowStockThreshold: 3,
        },
      },
    },
  });

  const lifecycleProduct = await prisma.product.create({
    data: {
      categoryId: category.id,
      name: `Lifecycle Item ${ts}`,
      slug: `lifecycle-item-${ts}`,
      price: 999,
      originalPrice: 1299,
      rating: 4.5,
      stock: 10,
      sku: `SKU-LIFE-${ts}`,
      isActive: true,
      inventory: {
        create: {
          sku: `SKU-LIFE-${ts}`,
          totalStock: 10,
          reservedStock: 0,
          soldStock: 0,
          lowStockThreshold: 3,
        },
      },
    },
  });

  try {
    await test("100 simultaneous checkouts for 10 units reserve at most 10 (no overselling)", async () => {
      const requests = Array.from({ length: 100 }, (_, idx) =>
        createOrder(user.id, {
          addressId: address.id,
          idempotencyKey: `conc_${ts}_${idx}`,
          items: [{ productId: limitedProduct.id, quantity: 1 }],
        })
      );

      const results = await Promise.allSettled(requests);
      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");

      assert.equal(fulfilled.length, 10, `Expected 10 successes, got ${fulfilled.length}`);
      assert.equal(rejected.length, 90, `Expected 90 rejections, got ${rejected.length}`);

      const inv = await prisma.inventory.findUniqueOrThrow({
        where: { productId: limitedProduct.id },
      });
      const prod = await prisma.product.findUniqueOrThrow({
        where: { id: limitedProduct.id },
      });

      assert.equal(inv.reservedStock, 10);
      assert.equal(inv.soldStock, 0);
      assert.equal(computeAvailableStock(inv), 0);
      assert.equal(prod.stock, 0);
    });

    await test("Duplicate checkout with same idempotencyKey does not reserve twice", async () => {
      const idemKey = `idem_${ts}_dup`;
      const first = await createOrder(user.id, {
        addressId: address.id,
        idempotencyKey: idemKey,
        items: [{ productId: lifecycleProduct.id, quantity: 2 }],
      });
      const second = await createOrder(user.id, {
        addressId: address.id,
        idempotencyKey: idemKey,
        items: [{ productId: lifecycleProduct.id, quantity: 2 }],
      });

      assert.equal(first.id, second.id);
      const inv = await prisma.inventory.findUniqueOrThrow({
        where: { productId: lifecycleProduct.id },
      });
      assert.equal(inv.reservedStock, 2);
      assert.equal(computeAvailableStock(inv), 8);
    });

    await test("Payment verification converts reservedStock to soldStock", async () => {
      const order = await createOrder(user.id, {
        addressId: address.id,
        idempotencyKey: `idem_${ts}_pay_ok`,
        items: [{ productId: lifecycleProduct.id, quantity: 3 }],
      });

      const verifyRes = await verifyPayment(user.id, {
        orderId: order.id,
        provider: "mock",
      });
      assert.equal(verifyRes.success, true);

      const inv = await prisma.inventory.findUniqueOrThrow({
        where: { productId: lifecycleProduct.id },
      });
      assert.equal(inv.soldStock, 3);
      assert.equal(inv.reservedStock, 2); // 2 from previous idempotency test
    });

    await test("Payment failure releases reservedStock back to availableStock", async () => {
      const beforeInv = await prisma.inventory.findUniqueOrThrow({
        where: { productId: lifecycleProduct.id },
      });
      const availableBefore = computeAvailableStock(beforeInv);

      const order = await createOrder(user.id, {
        addressId: address.id,
        idempotencyKey: `idem_${ts}_pay_fail`,
        items: [{ productId: lifecycleProduct.id, quantity: 2 }],
      });

      await failPayment(user.id, order.id, "Test card declined");

      const afterInv = await prisma.inventory.findUniqueOrThrow({
        where: { productId: lifecycleProduct.id },
      });
      assert.equal(computeAvailableStock(afterInv), availableBefore);
    });

    await test("Expired reservation sweeper releases stock and cancels unpaid order", async () => {
      const beforeInv = await prisma.inventory.findUniqueOrThrow({
        where: { productId: lifecycleProduct.id },
      });
      const availableBefore = computeAvailableStock(beforeInv);

      const order = await createOrder(user.id, {
        addressId: address.id,
        idempotencyKey: `idem_${ts}_expire`,
        items: [{ productId: lifecycleProduct.id, quantity: 1 }],
      });

      // Backdate reservation expiration
      await prisma.stockReservation.updateMany({
        where: { orderId: order.id },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });

      const released = await releaseExpiredReservations();
      assert.ok(released >= 1);

      const updatedOrder = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      assert.equal(updatedOrder.status, "CANCELLED");

      const afterInv = await prisma.inventory.findUniqueOrThrow({
        where: { productId: lifecycleProduct.id },
      });
      assert.equal(computeAvailableStock(afterInv), availableBefore);
    });

    await test("Admin restock, damaged stock, and movement history are auditable", async () => {
      await adjustAdminInventory(
        lifecycleProduct.id,
        { type: "RESTOCK", quantity: 5, reason: "Restock shipment" },
        admin.id
      );
      await adjustAdminInventory(
        lifecycleProduct.id,
        { type: "DAMAGED", quantity: 1, reason: "Damaged in warehouse" },
        admin.id
      );

      const movements = await getInventoryMovements(lifecycleProduct.id);
      assert.ok(movements.some((m) => m.type === "RESTOCK" && m.actorId === admin.id));
      assert.ok(movements.some((m) => m.type === "DAMAGED" && m.actorId === admin.id));
    });
  } finally {
    await prisma.order.deleteMany({ where: { userId: user.id } });
    await prisma.product.deleteMany({
      where: { id: { in: [limitedProduct.id, lifecycleProduct.id] } },
    });
    await prisma.address.deleteMany({ where: { userId: user.id } });
    await prisma.user.deleteMany({ where: { id: { in: [user.id, admin.id] } } });
    await prisma.$disconnect();
  }

  console.log(`\nTests complete: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runInventoryConcurrencyTests().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
