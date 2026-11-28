import prisma, { Prisma } from "../config/prisma.js";
import config from "../config/index.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";

export type StockDisplayStatus =
  | "IN_STOCK"
  | "LIMITED_STOCK"
  | "LOW_STOCK"
  | "OUT_OF_STOCK";

export function computeAvailableStock(inv: {
  totalStock: number;
  reservedStock: number;
  soldStock: number;
}): number {
  return Math.max(0, inv.totalStock - inv.reservedStock - inv.soldStock);
}

export function getStockDisplayInfo(
  availableStock: number,
  lowStockThreshold = config.lowStockThresholdDefault
) {
  if (availableStock <= 0) {
    return {
      status: "OUT_OF_STOCK" as StockDisplayStatus,
      label: "Out of stock",
      inStock: false,
      showExactCount: false,
      availableStock: 0,
    };
  }
  if (availableStock <= lowStockThreshold) {
    return {
      status: "LOW_STOCK" as StockDisplayStatus,
      label: `Only ${availableStock} left`,
      inStock: true,
      showExactCount: true,
      availableStock,
    };
  }
  if (availableStock <= config.limitedStockThresholdDefault) {
    return {
      status: "LIMITED_STOCK" as StockDisplayStatus,
      label: "Limited stock",
      inStock: true,
      showExactCount: false,
      availableStock,
    };
  }
  return {
    status: "IN_STOCK" as StockDisplayStatus,
    label: "In stock",
    inStock: true,
    showExactCount: false,
    availableStock,
  };
}

export async function ensureInventoryForProduct(
  tx: Prisma.TransactionClient | typeof prisma,
  productId: string
) {
  const existing = await tx.inventory.findUnique({ where: { productId } });
  if (existing) return existing;

  const product = await tx.product.findUnique({
    where: { id: productId },
    select: { id: true, sku: true, stock: true },
  });
  if (!product) {
    throw new AppError("Product not found", 404);
  }

  return tx.inventory.upsert({
    where: { productId: product.id },
    create: {
      productId: product.id,
      sku: product.sku,
      totalStock: Math.max(0, product.stock),
      reservedStock: 0,
      soldStock: 0,
      lowStockThreshold: config.lowStockThresholdDefault,
    },
    update: {},
  });
}

/**
 * Releases all expired ACTIVE stock reservations and cancels their unpaid PENDING orders.
 */
export async function releaseExpiredReservations(): Promise<number> {
  const now = new Date();
  const expired = await prisma.stockReservation.findMany({
    where: {
      status: "ACTIVE",
      expiresAt: { lt: now },
    },
    select: { orderId: true },
    distinct: ["orderId"],
    take: 50,
  });

  if (expired.length === 0) return 0;

  let releasedOrders = 0;
  for (const { orderId } of expired) {
    try {
      await prisma.$transaction(
        async (tx) => {
          const changed = await releaseReservationsForOrder(
            tx,
            orderId,
            "Reservation expired (unpaid order)",
            undefined,
            "EXPIRED"
          );
          if (changed > 0) {
            await tx.order.updateMany({
              where: { id: orderId, status: "PENDING" },
              data: { status: "CANCELLED" },
            });
            await tx.payment.updateMany({
              where: { orderId, status: "PENDING" },
              data: { status: "FAILED" },
            });
            releasedOrders++;
          }
        },
        { maxWait: 15000, timeout: 30000 }
      );
    } catch (err: any) {
      logger.error("Failed to release expired reservation", {
        orderId,
        error: err?.message || String(err),
      });
    }
  }

  if (releasedOrders > 0) {
    logger.info("Released expired stock reservations", { releasedOrders });
  }
  return releasedOrders;
}

/**
 * Atomically reserves stock for an order inside an active Prisma transaction.
 * Uses PostgreSQL conditional UPDATE (`totalStock - reservedStock - soldStock >= qty`)
 * and deterministic productId ordering to prevent race conditions and deadlocks.
 */
export async function reserveStockForOrder(
  tx: Prisma.TransactionClient,
  params: {
    orderId: string;
    userId: string;
    items: { productId: string; productName: string; quantity: number }[];
    expiresAt: Date;
  }
) {
  const sortedItems = [...params.items].sort((a, b) =>
    a.productId.localeCompare(b.productId)
  );

  for (const item of sortedItems) {
    await ensureInventoryForProduct(tx, item.productId);

    // Atomic conditional update in PostgreSQL — prevents overselling under concurrency
    const affectedRows = await tx.$executeRaw`
      UPDATE "Inventory"
      SET "reservedStock" = "reservedStock" + ${item.quantity},
          "updatedAt" = NOW()
      WHERE "productId" = ${item.productId}
        AND ("totalStock" - "reservedStock" - "soldStock") >= ${item.quantity}
    `;

    if (affectedRows !== 1) {
      throw new AppError(
        `Insufficient stock for "${item.productName}". Please adjust your quantity.`,
        400
      );
    }

    const updatedInv = await tx.inventory.findUniqueOrThrow({
      where: { productId: item.productId },
    });
    const newAvailable = computeAvailableStock(updatedInv);
    const previousAvailable = newAvailable + item.quantity;

    await tx.product.update({
      where: { id: item.productId },
      data: { stock: newAvailable },
    });

    await tx.stockReservation.create({
      data: {
        inventoryId: updatedInv.id,
        productId: item.productId,
        orderId: params.orderId,
        userId: params.userId,
        quantity: item.quantity,
        status: "ACTIVE",
        expiresAt: params.expiresAt,
      },
    });

    await tx.inventoryMovement.create({
      data: {
        inventoryId: updatedInv.id,
        productId: item.productId,
        type: "RESERVE",
        quantity: item.quantity,
        previousAvailable,
        newAvailable,
        reason: "Checkout stock reservation",
        actorId: params.userId,
        orderId: params.orderId,
      },
    });
  }
}

/**
 * Converts ACTIVE reservations for an order into SOLD stock upon payment success.
 * Idempotent: already-CONFIRMED reservations are skipped safely.
 */
export async function confirmReservationsForOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  actorId?: string
) {
  const reservations = await tx.stockReservation.findMany({
    where: { orderId, status: "ACTIVE" },
  });

  for (const res of reservations) {
    const transitioned = await tx.stockReservation.updateMany({
      where: { id: res.id, status: "ACTIVE" },
      data: { status: "CONFIRMED" },
    });
    if (transitioned.count !== 1) continue;

    const updatedInv = await tx.inventory.update({
      where: { id: res.inventoryId },
      data: {
        reservedStock: { decrement: res.quantity },
        soldStock: { increment: res.quantity },
      },
    });

    const available = computeAvailableStock(updatedInv);

    await tx.inventoryMovement.create({
      data: {
        inventoryId: updatedInv.id,
        productId: res.productId,
        type: "SALE",
        quantity: res.quantity,
        previousAvailable: available,
        newAvailable: available,
        reason: "Payment confirmed — reserved stock converted to sold",
        actorId: actorId ?? res.userId,
        orderId,
      },
    });
  }
}

/**
 * Releases ACTIVE reservations back to available stock (payment failure, expiry, or unpaid cancel).
 */
export async function releaseReservationsForOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  reason: string,
  actorId?: string,
  targetStatus: "RELEASED" | "EXPIRED" = "RELEASED"
): Promise<number> {
  const reservations = await tx.stockReservation.findMany({
    where: { orderId, status: "ACTIVE" },
  });

  let releasedCount = 0;

  for (const res of reservations) {
    const transitioned = await tx.stockReservation.updateMany({
      where: { id: res.id, status: "ACTIVE" },
      data: { status: targetStatus },
    });
    if (transitioned.count !== 1) continue;

    const updatedInv = await tx.inventory.update({
      where: { id: res.inventoryId },
      data: {
        reservedStock: { decrement: res.quantity },
      },
    });

    const newAvailable = computeAvailableStock(updatedInv);
    const previousAvailable = Math.max(0, newAvailable - res.quantity);

    await tx.product.update({
      where: { id: res.productId },
      data: { stock: newAvailable },
    });

    await tx.inventoryMovement.create({
      data: {
        inventoryId: updatedInv.id,
        productId: res.productId,
        type: "RELEASE",
        quantity: res.quantity,
        previousAvailable,
        newAvailable,
        reason,
        actorId: actorId ?? null,
        orderId,
      },
    });

    releasedCount++;
  }

  return releasedCount;
}

/**
 * Restores stock for an order that is cancelled or refunded (handles both ACTIVE and CONFIRMED reservations).
 */
export async function restoreStockForOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  reason: string,
  actorId?: string
) {
  await releaseReservationsForOrder(tx, orderId, reason, actorId, "RELEASED");

  const confirmed = await tx.stockReservation.findMany({
    where: { orderId, status: "CONFIRMED" },
  });

  for (const res of confirmed) {
    const transitioned = await tx.stockReservation.updateMany({
      where: { id: res.id, status: "CONFIRMED" },
      data: { status: "RELEASED" },
    });
    if (transitioned.count !== 1) continue;

    const updatedInv = await tx.inventory.update({
      where: { id: res.inventoryId },
      data: {
        soldStock: { decrement: res.quantity },
      },
    });

    const newAvailable = computeAvailableStock(updatedInv);
    const previousAvailable = Math.max(0, newAvailable - res.quantity);

    await tx.product.update({
      where: { id: res.productId },
      data: { stock: newAvailable },
    });

    await tx.inventoryMovement.create({
      data: {
        inventoryId: updatedInv.id,
        productId: res.productId,
        type: "RETURN",
        quantity: res.quantity,
        previousAvailable,
        newAvailable,
        reason,
        actorId: actorId ?? null,
        orderId,
      },
    });
  }
}

export async function getProductAvailability(productIdOrSlug: string) {
  await releaseExpiredReservations().catch(() => {});

  const product = await prisma.product.findFirst({
    where: { OR: [{ id: productIdOrSlug }, { slug: productIdOrSlug }] },
    include: { inventory: true },
  });

  if (!product || !product.isActive) {
    throw new AppError("Product not found", 404);
  }

  const inv = product.inventory ?? (await ensureInventoryForProduct(prisma, product.id));
  const availableStock = computeAvailableStock(inv);
  const display = getStockDisplayInfo(availableStock, inv.lowStockThreshold);

  return {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    ...display,
  };
}

export async function getBatchAvailability(productIds: string[]) {
  await releaseExpiredReservations().catch(() => {});

  const products = await prisma.product.findMany({
    where: {
      OR: [{ id: { in: productIds } }, { slug: { in: productIds } }],
    },
    include: { inventory: true },
  });

  const results: Record<string, ReturnType<typeof getStockDisplayInfo> & { productId: string; isActive: boolean }> = {};

  for (const p of products) {
    const inv = p.inventory ?? (await ensureInventoryForProduct(prisma, p.id));
    const availableStock = computeAvailableStock(inv);
    const display = getStockDisplayInfo(availableStock, inv.lowStockThreshold);
    const entry = {
      productId: p.id,
      isActive: p.isActive,
      ...display,
    };
    results[p.id] = entry;
    results[p.slug] = entry;
  }

  return results;
}

export async function getAdminInventoryList(query: {
  page?: number;
  limit?: number;
  search?: string | undefined;
  filter?: "all" | "available" | "low_stock" | "out_of_stock";
}) {
  await releaseExpiredReservations().catch(() => {});

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

  const where: Prisma.ProductWhereInput = {};
  if (query.search && query.search.trim()) {
    const term = query.search.trim();
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { sku: { contains: term, mode: "insensitive" } },
    ];
  }

  const products = await prisma.product.findMany({
    where,
    include: {
      category: { select: { id: true, name: true } },
      inventory: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  const formatted = await Promise.all(
    products.map(async (p) => {
      const inv = p.inventory ?? (await ensureInventoryForProduct(prisma, p.id));
      const availableStock = computeAvailableStock(inv);
      const display = getStockDisplayInfo(availableStock, inv.lowStockThreshold);
      return {
        productId: p.id,
        name: p.name,
        slug: p.slug,
        sku: inv.sku,
        categoryName: p.category?.name ?? "",
        isActive: p.isActive,
        totalStock: inv.totalStock,
        reservedStock: inv.reservedStock,
        soldStock: inv.soldStock,
        availableStock,
        lowStockThreshold: inv.lowStockThreshold,
        displayStatus: display.status,
        displayLabel: display.label,
        updatedAt: inv.updatedAt,
      };
    })
  );

  const filtered = formatted.filter((item) => {
    switch (query.filter) {
      case "out_of_stock":
        return item.availableStock <= 0;
      case "low_stock":
        return item.availableStock > 0 && item.availableStock <= item.lowStockThreshold;
      case "available":
        return item.availableStock > 0;
      case "all":
      default:
        return true;
    }
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const paged = filtered.slice((page - 1) * limit, page * limit);

  return {
    items: paged,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

export async function adjustAdminInventory(
  productId: string,
  input: {
    type: "RESTOCK" | "ADJUSTMENT" | "DAMAGED" | "RETURN" | "THRESHOLD";
    quantity?: number | undefined;
    lowStockThreshold?: number | undefined;
    reason: string;
  },
  actorId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const inv = await ensureInventoryForProduct(tx, productId);
      const previousAvailable = computeAvailableStock(inv);

      if (input.type === "THRESHOLD") {
        if (input.lowStockThreshold === undefined) {
          throw new AppError("lowStockThreshold is required", 400);
        }
        const updated = await tx.inventory.update({
          where: { id: inv.id },
          data: { lowStockThreshold: input.lowStockThreshold },
        });
        return {
          ...updated,
          availableStock: computeAvailableStock(updated),
        };
      }

      const qty = input.quantity ?? 0;
      if (qty === 0) {
        throw new AppError("Quantity must be non-zero", 400);
      }

      let newTotalStock = inv.totalStock;
      let newSoldStock = inv.soldStock;
      let movementQty = Math.abs(qty);

      switch (input.type) {
        case "RESTOCK":
          if (qty <= 0) throw new AppError("Restock quantity must be positive", 400);
          newTotalStock += qty;
          break;
        case "DAMAGED":
          if (qty <= 0) throw new AppError("Damaged quantity must be positive", 400);
          if (previousAvailable < qty) {
            throw new AppError(
              `Cannot mark ${qty} units damaged; only ${previousAvailable} available`,
              400
            );
          }
          newTotalStock -= qty;
          break;
        case "RETURN":
          if (qty <= 0) throw new AppError("Return quantity must be positive", 400);
          if (inv.soldStock >= qty) {
            newSoldStock -= qty;
          } else {
            newTotalStock += qty;
          }
          break;
        case "ADJUSTMENT":
          newTotalStock += qty;
          if (newTotalStock < inv.reservedStock + inv.soldStock) {
            throw new AppError(
              "Adjustment would cause negative available stock",
              400
            );
          }
          break;
      }

      const updatedInv = await tx.inventory.update({
        where: { id: inv.id },
        data: {
          totalStock: newTotalStock,
          soldStock: newSoldStock,
        },
      });

      const newAvailable = computeAvailableStock(updatedInv);

      await tx.product.update({
        where: { id: productId },
        data: { stock: newAvailable },
      });

      await tx.inventoryMovement.create({
        data: {
          inventoryId: updatedInv.id,
          productId,
          type: input.type,
          quantity: movementQty,
          previousAvailable,
          newAvailable,
          reason: input.reason,
          actorId,
        },
      });

      return {
        ...updatedInv,
        availableStock: newAvailable,
      };
    },
    { maxWait: 15000, timeout: 30000 }
  );
}

export async function getInventoryMovements(productId: string) {
  const inv = await ensureInventoryForProduct(prisma, productId);
  return prisma.inventoryMovement.findMany({
    where: { inventoryId: inv.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function exportInventoryCsv(): Promise<string> {
  const { items } = await getAdminInventoryList({ page: 1, limit: 100, filter: "all" });
  const header = "ProductID,Name,SKU,Category,TotalStock,ReservedStock,SoldStock,AvailableStock,LowStockThreshold,Status";
  const rows = items.map((i) =>
    [
      i.productId,
      `"${i.name.replace(/"/g, '""')}"`,
      i.sku,
      `"${i.categoryName.replace(/"/g, '""')}"`,
      i.totalStock,
      i.reservedStock,
      i.soldStock,
      i.availableStock,
      i.lowStockThreshold,
      i.displayStatus,
    ].join(",")
  );
  return [header, ...rows].join("\n");
}
