import prisma, { Prisma } from "../config/prisma.js";
import config from "../config/index.js";
import { AppError } from "../utils/AppError.js";
import { publicCache } from "../utils/cache.js";
import { formatProduct } from "./productService.js";
import { logAdminAction } from "./adminActivityService.js";
import emailService from "../email/email.service.js";
import { updateOrderStatus } from "./orderService.js";
import { processRefund } from "../payments/payment.service.js";
import { computeAvailableStock } from "./inventoryService.js";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ============================================================================
// 1. DASHBOARD OVERVIEW & ANALYTICS (Real PostgreSQL Aggregations)
// ============================================================================
export async function getAdminDashboardMetrics() {
  const [
    revenueAgg,
    totalOrders,
    pendingOrders,
    awaitingFulfillment,
    cancelledOrders,
    totalCustomers,
    totalProducts,
    successPayments,
    failedPayments,
    recentOrders,
    inventories,
    paidOrdersForTrend,
    topOrderItems,
  ] = await Promise.all([
    // Revenue rule: only non-cancelled orders with SUCCESS payment
    prisma.order.aggregate({
      where: {
        status: { not: "CANCELLED" },
        payment: { is: { status: "SUCCESS" } },
      },
      _sum: { totalAmount: true },
    }),
    prisma.order.count(),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.order.count({ where: { status: { in: ["CONFIRMED", "PROCESSING"] } } }),
    prisma.order.count({ where: { status: "CANCELLED" } }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.product.count(),
    prisma.payment.count({ where: { status: "SUCCESS" } }),
    prisma.payment.count({ where: { status: "FAILED" } }),
    prisma.order.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true } },
        payment: { select: { status: true, provider: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.inventory.findMany({
      select: {
        totalStock: true,
        reservedStock: true,
        soldStock: true,
        lowStockThreshold: true,
      },
    }),
    prisma.order.findMany({
      where: {
        status: { not: "CANCELLED" },
        payment: { is: { status: "SUCCESS" } },
        createdAt: { gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
      },
      select: { createdAt: true, totalAmount: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.orderItem.groupBy({
      by: ["productId", "productName"],
      where: {
        order: { status: { not: "CANCELLED" } },
      },
      _sum: { quantity: true, subtotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
  ]);

  let lowStockProducts = 0;
  let outOfStockProducts = 0;
  for (const inv of inventories) {
    const available = computeAvailableStock(inv);
    if (available <= 0) {
      outOfStockProducts++;
    } else if (available <= inv.lowStockThreshold) {
      lowStockProducts++;
    }
  }

  // Group 14-day sales trend by YYYY-MM-DD
  const trendMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    trendMap.set(key, { date: key, revenue: 0, orders: 0 });
  }
  for (const o of paidOrdersForTrend) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const entry = trendMap.get(key);
    if (entry) {
      entry.revenue += Number(o.totalAmount);
      entry.orders += 1;
    }
  }

  return {
    kpis: {
      totalRevenue: Number(revenueAgg._sum.totalAmount ?? 0),
      totalOrders,
      totalCustomers,
      totalProducts,
      pendingOrders,
      awaitingFulfillment,
      cancelledOrders,
      lowStockProducts,
      outOfStockProducts,
      successfulPayments: successPayments,
      failedPayments,
    },
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.user.name,
      customerEmail: o.user.email,
      totalAmount: Number(o.totalAmount),
      status: o.status,
      paymentStatus: o.payment?.status ?? "PENDING",
      itemCount: o._count.items,
      createdAt: o.createdAt,
    })),
    topSellingProducts: topOrderItems.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      unitsSold: item._sum.quantity ?? 0,
      revenue: Number(item._sum.subtotal ?? 0),
    })),
    salesTrend: Array.from(trendMap.values()),
  };
}

export async function getAdminAnalytics(range: "7d" | "30d" | "90d" | "all" = "30d") {
  const daysMap = { "7d": 7, "30d": 30, "90d": 90, all: 3650 };
  const days = daysMap[range] ?? 30;
  const since =
    range === "all" ? new Date(0) : new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [orders, payments, orderItems, inventories] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: since } },
      select: {
        id: true,
        status: true,
        totalAmount: true,
        createdAt: true,
        payment: { select: { status: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.payment.findMany({
      where: { createdAt: { gte: since } },
      select: { status: true, amount: true },
    }),
    prisma.orderItem.findMany({
      where: {
        order: {
          createdAt: { gte: since },
          status: { not: "CANCELLED" },
          payment: { is: { status: "SUCCESS" } },
        },
      },
      select: {
        productId: true,
        productName: true,
        quantity: true,
        subtotal: true,
        product: {
          select: {
            category: { select: { name: true } },
          },
        },
      },
    }),
    prisma.inventory.findMany({
      select: {
        totalStock: true,
        reservedStock: true,
        soldStock: true,
        lowStockThreshold: true,
      },
    }),
  ]);

  // Revenue rules: only orders where status != CANCELLED and payment.status == SUCCESS
  const paidOrders = orders.filter(
    (o) => o.status !== "CANCELLED" && o.payment?.status === "SUCCESS"
  );
  const totalRevenue = paidOrders.reduce((s, o) => s + Number(o.totalAmount), 0);
  const averageOrderValue = paidOrders.length > 0 ? totalRevenue / paidOrders.length : 0;

  const cancelledCount = orders.filter((o) => o.status === "CANCELLED").length;
  const refundedCount = payments.filter((p) => p.status === "REFUNDED").length;
  const cancellationRate = orders.length > 0 ? (cancelledCount / orders.length) * 100 : 0;
  const returnRate = payments.length > 0 ? (refundedCount / payments.length) * 100 : 0;

  // Daily revenue & orders
  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (const o of orders) {
    const day = o.createdAt.toISOString().slice(0, 10);
    const cur = dailyMap.get(day) ?? { date: day, revenue: 0, orders: 0 };
    cur.orders += 1;
    if (o.status !== "CANCELLED" && o.payment?.status === "SUCCESS") {
      cur.revenue += Number(o.totalAmount);
    }
    dailyMap.set(day, cur);
  }

  // Sales by category
  const catMap = new Map<string, { category: string; revenue: number; units: number }>();
  const prodMap = new Map<
    string,
    { productId: string; name: string; units: number; revenue: number }
  >();

  for (const item of orderItems) {
    const catName = item.product?.category?.name ?? "Uncategorized";
    const catCur = catMap.get(catName) ?? { category: catName, revenue: 0, units: 0 };
    catCur.revenue += Number(item.subtotal);
    catCur.units += item.quantity;
    catMap.set(catName, catCur);

    const key = item.productId ?? item.productName;
    const pCur = prodMap.get(key) ?? {
      productId: key,
      name: item.productName,
      units: 0,
      revenue: 0,
    };
    pCur.units += item.quantity;
    pCur.revenue += Number(item.subtotal);
    prodMap.set(key, pCur);
  }

  const paymentBreakdown = {
    SUCCESS: payments.filter((p) => p.status === "SUCCESS").length,
    FAILED: payments.filter((p) => p.status === "FAILED").length,
    PENDING: payments.filter((p) => p.status === "PENDING").length,
    REFUNDED: refundedCount,
  };

  const inventorySummary = {
    totalSkus: inventories.length,
    totalUnits: inventories.reduce((s, i) => s + i.totalStock, 0),
    reservedUnits: inventories.reduce((s, i) => s + i.reservedStock, 0),
    soldUnits: inventories.reduce((s, i) => s + i.soldStock, 0),
    lowStockSkus: inventories.filter((i) => {
      const avail = computeAvailableStock(i);
      return avail > 0 && avail <= i.lowStockThreshold;
    }).length,
    outOfStockSkus: inventories.filter((i) => computeAvailableStock(i) <= 0).length,
  };

  return {
    range,
    revenueRule: "Includes non-cancelled orders with verified SUCCESS payments only.",
    summary: {
      totalRevenue,
      paidOrderCount: paidOrders.length,
      totalOrderCount: orders.length,
      averageOrderValue: Math.round(averageOrderValue * 100) / 100,
      cancellationRate: Math.round(cancellationRate * 10) / 10,
      returnRate: Math.round(returnRate * 10) / 10,
    },
    dailySeries: Array.from(dailyMap.values()),
    salesByCategory: Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue),
    topProducts: Array.from(prodMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10),
    paymentBreakdown,
    inventorySummary,
  };
}

// ============================================================================
// 2. ADMIN PRODUCT MANAGEMENT
// ============================================================================
export async function getAdminProducts(query: {
  page: number;
  limit: number;
  search?: string | undefined;
  category?: string | undefined;
  status: "all" | "active" | "archived";
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
  sort: "newest" | "price_asc" | "price_desc" | "stock_asc" | "name_asc";
}) {
  const skip = (query.page - 1) * query.limit;
  const andConditions: Prisma.ProductWhereInput[] = [];

  if (query.status === "active") andConditions.push({ isActive: true });
  if (query.status === "archived") andConditions.push({ isActive: false });

  if (query.category && query.category !== "all") {
    andConditions.push({
      OR: [{ categoryId: query.category }, { category: { slug: query.category } }],
    });
  }

  if (query.search) {
    andConditions.push({
      OR: [
        { name: { contains: query.search, mode: "insensitive" } },
        { sku: { contains: query.search, mode: "insensitive" } },
      ],
    });
  }

  if (query.minPrice !== undefined) {
    andConditions.push({ price: { gte: query.minPrice } });
  }
  if (query.maxPrice !== undefined) {
    andConditions.push({ price: { lte: query.maxPrice } });
  }

  const where: Prisma.ProductWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: "desc" };
  if (query.sort === "price_asc") orderBy = { price: "asc" };
  else if (query.sort === "price_desc") orderBy = { price: "desc" };
  else if (query.sort === "stock_asc") orderBy = { stock: "asc" };
  else if (query.sort === "name_asc") orderBy = { name: "asc" };

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: {
        category: true,
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
        },
        inventory: true,
      },
      orderBy,
      skip,
      take: query.limit,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  return {
    products: products.map(formatProduct),
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
  };
}

export async function updateAdminProduct(
  productId: string,
  data: {
    name?: string | undefined;
    categoryId?: string | undefined;
    description?: string | null | undefined;
    price?: number | undefined;
    originalPrice?: number | undefined;
    badge?: string | null | undefined;
    colors?: string[] | undefined;
    sizes?: string[] | undefined;
    features?: string[] | undefined;
    sku?: string | undefined;
    isActive?: boolean | undefined;
  },
  adminId: string
) {
  const existing = await prisma.product.findUnique({ where: { id: productId } });
  if (!existing) {
    throw new AppError("Product not found", 404);
  }

  if (data.categoryId) {
    const cat = await prisma.category.findUnique({ where: { id: data.categoryId } });
    if (!cat) throw new AppError("Category not found", 404);
  }

  const updateData: Prisma.ProductUpdateInput = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.categoryId !== undefined) updateData.category = { connect: { id: data.categoryId } };
  if (data.description !== undefined) updateData.description = data.description;
  if (data.price !== undefined) updateData.price = new Prisma.Decimal(data.price);
  if (data.originalPrice !== undefined)
    updateData.originalPrice = new Prisma.Decimal(data.originalPrice);
  if (data.badge !== undefined) updateData.badge = data.badge;
  if (data.colors !== undefined) updateData.colors = data.colors;
  if (data.sizes !== undefined) updateData.sizes = data.sizes;
  if (data.features !== undefined) updateData.features = data.features;
  if (data.sku !== undefined) updateData.sku = data.sku;
  if (data.isActive !== undefined) updateData.isActive = data.isActive;

  try {
    const updated = await prisma.product.update({
      where: { id: productId },
      data: updateData,
      include: {
        category: true,
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
        },
      },
    });

    if (data.sku !== undefined) {
      await prisma.inventory.updateMany({
        where: { productId },
        data: { sku: data.sku },
      });
    }

    const action =
      data.isActive !== undefined && data.isActive !== existing.isActive
        ? data.isActive
          ? "PRODUCT_PUBLISHED"
          : "PRODUCT_ARCHIVED"
        : data.price !== undefined && Number(data.price) !== Number(existing.price)
        ? "PRODUCT_PRICE_CHANGED"
        : "PRODUCT_UPDATED";

    await logAdminAction({
      adminId,
      action,
      entityType: "PRODUCT",
      entityId: productId,
      beforeValue: {
        name: existing.name,
        price: Number(existing.price),
        isActive: existing.isActive,
        sku: existing.sku,
      },
      afterValue: {
        name: updated.name,
        price: Number(updated.price),
        isActive: updated.isActive,
        sku: updated.sku,
      },
    });

    return formatProduct(updated);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("A product with this SKU already exists", 409);
    }
    throw err;
  }
}

export async function deleteAdminProduct(productId: string, adminId: string) {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
    include: { _count: { select: { orderItems: true } } },
  });
  if (!existing) {
    throw new AppError("Product not found", 404);
  }

  if (existing._count.orderItems > 0) {
    throw new AppError(
      "Cannot delete product with existing order history. Archive/deactivate it instead.",
      400
    );
  }

  await prisma.product.delete({ where: { id: productId } });

  await logAdminAction({
    adminId,
    action: "PRODUCT_DELETED",
    entityType: "PRODUCT",
    entityId: productId,
    beforeValue: { name: existing.name, sku: existing.sku },
  });
}

// ============================================================================
// 3. ADMIN CATEGORY MANAGEMENT
// ============================================================================
export async function getAdminCategories() {
  const categories = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    imageUrl: c.imageUrl,
    isActive: c.isActive,
    sortOrder: c.sortOrder,
    productCount: c._count.products,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));
}

export async function createAdminCategory(
  data: {
    name: string;
    slug?: string | undefined;
    description?: string | null | undefined;
    imageUrl?: string | null | undefined;
    isActive: boolean;
    sortOrder: number;
  },
  adminId: string
) {
  const slug = slugify(data.slug || data.name);
  if (!slug) throw new AppError("Valid category slug is required", 400);

  try {
    const created = await prisma.category.create({
      data: {
        name: data.name,
        slug,
        description: data.description ?? null,
        imageUrl: data.imageUrl || null,
        isActive: data.isActive,
        sortOrder: data.sortOrder,
      },
    });

    await logAdminAction({
      adminId,
      action: "CATEGORY_CREATED",
      entityType: "CATEGORY",
      entityId: created.id,
      afterValue: { name: created.name, slug: created.slug },
    });

    publicCache.invalidatePrefix("categories:");
    return created;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("A category with this name or slug already exists", 409);
    }
    throw err;
  }
}

export async function updateAdminCategory(
  categoryId: string,
  data: {
    name: string;
    slug?: string | undefined;
    description?: string | null | undefined;
    imageUrl?: string | null | undefined;
    isActive: boolean;
    sortOrder: number;
  },
  adminId: string
) {
  const existing = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!existing) throw new AppError("Category not found", 404);

  const slug = slugify(data.slug || data.name);
  try {
    const updated = await prisma.category.update({
      where: { id: categoryId },
      data: {
        name: data.name,
        slug,
        description: data.description ?? null,
        imageUrl: data.imageUrl || null,
        isActive: data.isActive,
        sortOrder: data.sortOrder,
      },
    });

    await logAdminAction({
      adminId,
      action: "CATEGORY_UPDATED",
      entityType: "CATEGORY",
      entityId: categoryId,
      beforeValue: { name: existing.name, slug: existing.slug, isActive: existing.isActive },
      afterValue: { name: updated.name, slug: updated.slug, isActive: updated.isActive },
    });

    publicCache.invalidatePrefix("categories:");
    return updated;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("A category with this name or slug already exists", 409);
    }
    throw err;
  }
}

export async function deleteAdminCategory(categoryId: string, adminId: string) {
  const existing = await prisma.category.findUnique({
    where: { id: categoryId },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) throw new AppError("Category not found", 404);

  if (existing._count.products > 0) {
    throw new AppError(
      `Cannot delete category with ${existing._count.products} assigned product(s). Reassign or deactivate it instead.`,
      400
    );
  }

  await prisma.category.delete({ where: { id: categoryId } });

  await logAdminAction({
    adminId,
    action: "CATEGORY_DELETED",
    entityType: "CATEGORY",
    entityId: categoryId,
    beforeValue: { name: existing.name, slug: existing.slug },
  });

  publicCache.invalidatePrefix("categories:");
}

// ============================================================================
// 4. ADMIN ORDER MANAGEMENT
// ============================================================================
export async function getAdminOrders(query: {
  page: number;
  limit: number;
  search?: string | undefined;
  status: string;
  paymentStatus: string;
  customerId?: string | undefined;
  fromDate?: string | undefined;
  toDate?: string | undefined;
}) {
  const skip = (query.page - 1) * query.limit;
  const andConditions: Prisma.OrderWhereInput[] = [];

  if (query.status !== "all") {
    andConditions.push({ status: query.status as any });
  }
  if (query.paymentStatus !== "all") {
    andConditions.push({ payment: { is: { status: query.paymentStatus as any } } });
  }
  if (query.customerId) {
    andConditions.push({ userId: query.customerId });
  }
  if (query.fromDate) {
    andConditions.push({ createdAt: { gte: new Date(query.fromDate) } });
  }
  if (query.toDate) {
    const end = new Date(query.toDate);
    end.setHours(23, 59, 59, 999);
    andConditions.push({ createdAt: { lte: end } });
  }
  if (query.search) {
    andConditions.push({
      OR: [
        { orderNumber: { contains: query.search, mode: "insensitive" } },
        { user: { name: { contains: query.search, mode: "insensitive" } } },
        { user: { email: { contains: query.search, mode: "insensitive" } } },
      ],
    });
  }

  const where: Prisma.OrderWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        payment: {
          select: {
            id: true,
            provider: true,
            providerPaymentId: true,
            status: true,
            amount: true,
            createdAt: true,
          },
        },
        address: true,
        items: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: query.limit,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  return {
    orders: orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      trackingNumber: o.trackingNumber,
      carrier: o.carrier,
      subtotal: Number(o.subtotal),
      shippingAmount: Number(o.shippingAmount),
      taxAmount: Number(o.taxAmount),
      totalAmount: Number(o.totalAmount),
      customer: o.user,
      address: o.address,
      payment: o.payment
        ? { ...o.payment, amount: Number(o.payment.amount) }
        : null,
      items: o.items.map((i) => ({
        id: i.id,
        productId: i.productId,
        productName: i.productName,
        unitPrice: Number(i.unitPrice),
        quantity: i.quantity,
        subtotal: Number(i.subtotal),
      })),
      statusHistory: o.statusHistory,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    })),
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
  };
}

export async function adminChangeOrderStatus(
  orderId: string,
  newStatus: string,
  adminId: string,
  note?: string
) {
  const before = await prisma.order.findFirst({
    where: { OR: [{ id: orderId }, { orderNumber: orderId }] },
    select: { id: true, status: true, orderNumber: true },
  });
  if (!before) throw new AppError("Order not found", 404);

  const updated = await updateOrderStatus(orderId, newStatus, "ADMIN");

  await prisma.orderStatusHistory.create({
    data: {
      orderId: before.id,
      status: newStatus as any,
      note: note || `Status updated from ${before.status} to ${newStatus}`,
      actorId: adminId,
    },
  });

  await logAdminAction({
    adminId,
    action: "ORDER_STATUS_CHANGED",
    entityType: "ORDER",
    entityId: before.id,
    reason: note,
    beforeValue: { status: before.status },
    afterValue: { status: newStatus },
  });

  // Dispatch order status update email via outbox (non-blocking)
  prisma.order
    .findUnique({
      where: { id: before.id },
      include: { user: { select: { name: true, email: true } } },
    })
    .then((fullOrder) => {
      if (!fullOrder) return;
      return emailService.dispatchOrderEmailWithOutbox(
        fullOrder.id,
        `ORDER_STATUS_${newStatus}`,
        fullOrder.user.email,
        () =>
          emailService.sendOrderStatusEmail({
            customerName: fullOrder.user.name,
            customerEmail: fullOrder.user.email,
            orderNumber: fullOrder.orderNumber,
            newStatus,
            trackingNumber: fullOrder.trackingNumber,
            carrier: fullOrder.carrier,
          })
      );
    })
    .catch(() => {});

  return updated;
}

export async function adminUpdateOrderTracking(
  orderId: string,
  data: { trackingNumber: string; carrier: string; note?: string | undefined },
  adminId: string
) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new AppError("Order not found", 404);

  const updated = await prisma.order.update({
    where: { id: orderId },
    data: {
      trackingNumber: data.trackingNumber,
      carrier: data.carrier,
    },
  });

  await prisma.orderStatusHistory.create({
    data: {
      orderId: order.id,
      status: order.status,
      note: data.note || `Tracking updated: ${data.carrier} (${data.trackingNumber})`,
      actorId: adminId,
    },
  });

  await logAdminAction({
    adminId,
    action: "ORDER_TRACKING_UPDATED",
    entityType: "ORDER",
    entityId: order.id,
    afterValue: { trackingNumber: data.trackingNumber, carrier: data.carrier },
  });

  return updated;
}

// ============================================================================
// 5. ADMIN PAYMENT MANAGEMENT
// ============================================================================
export async function getAdminPayments(query: {
  page: number;
  limit: number;
  status: string;
  search?: string | undefined;
}) {
  const skip = (query.page - 1) * query.limit;
  const andConditions: Prisma.PaymentWhereInput[] = [];

  if (query.status !== "all") {
    andConditions.push({ status: query.status as any });
  }
  if (query.search) {
    andConditions.push({
      OR: [
        { id: { contains: query.search, mode: "insensitive" } },
        { providerPaymentId: { contains: query.search, mode: "insensitive" } },
        { order: { orderNumber: { contains: query.search, mode: "insensitive" } } },
        { order: { user: { email: { contains: query.search, mode: "insensitive" } } } },
      ],
    });
  }

  const where: Prisma.PaymentWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const [total, payments] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      select: {
        id: true,
        orderId: true,
        provider: true,
        providerOrderId: true,
        providerPaymentId: true,
        method: true,
        amount: true,
        refundedAmount: true,
        failureReason: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            user: { select: { id: true, name: true, email: true } },
            items: { select: { id: true, productName: true, quantity: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: query.limit,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  return {
    payments: payments.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      orderNumber: p.order.orderNumber,
      orderStatus: p.order.status,
      customer: p.order.user,
      provider: p.provider,
      providerOrderId: p.providerOrderId,
      providerPaymentId: p.providerPaymentId,
      method: p.method,
      amount: Number(p.amount),
      refundedAmount: Number(p.refundedAmount ?? 0),
      failureReason: p.failureReason,
      status: p.status,
      items: p.order.items,
      refundSupported: p.provider === config.paymentProvider || p.provider === "razorpay",
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    })),
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
  };
}

export async function getAdminWebhookEvents(limit = 50) {
  return prisma.webhookEvent.findMany({
    orderBy: { processedAt: "desc" },
    take: Math.min(100, Math.max(1, limit)),
  });
}

export async function adminRefundPayment(
  paymentId: string,
  reason: string | undefined,
  adminId: string
) {
  const result = await processRefund(adminId, paymentId, reason, true);

  await logAdminAction({
    adminId,
    action: "PAYMENT_REFUNDED",
    entityType: "PAYMENT",
    entityId: paymentId,
    reason,
    afterValue: { status: result.status, amount: result.amount },
  });

  return result;
}

// ============================================================================
// 6. ADMIN CUSTOMER MANAGEMENT
// ============================================================================
export async function getAdminCustomers(query: {
  page: number;
  limit: number;
  search?: string | undefined;
  status: "all" | "active" | "suspended";
}) {
  const skip = (query.page - 1) * query.limit;
  const andConditions: Prisma.UserWhereInput[] = [{ role: "CUSTOMER" }];

  if (query.status === "active") andConditions.push({ isSuspended: false });
  if (query.status === "suspended") andConditions.push({ isSuspended: true });

  if (query.search) {
    andConditions.push({
      OR: [
        { name: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
      ],
    });
  }

  const where: Prisma.UserWhereInput = { AND: andConditions };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        isSuspended: true,
        suspendedReason: true,
        createdAt: true,
        orders: {
          select: {
            id: true,
            totalAmount: true,
            status: true,
            payment: { select: { status: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: query.limit,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  return {
    customers: users.map((u) => {
      const totalPurchaseValue = u.orders
        .filter((o) => o.status !== "CANCELLED" && o.payment?.status === "SUCCESS")
        .reduce((s, o) => s + Number(o.totalAmount), 0);

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: u.emailVerified,
        isSuspended: u.isSuspended,
        suspendedReason: u.suspendedReason,
        totalOrders: u.orders.length,
        totalPurchaseValue,
        createdAt: u.createdAt,
      };
    }),
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
  };
}

export async function getAdminCustomerDetail(customerId: string) {
  const user = await prisma.user.findUnique({
    where: { id: customerId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      emailVerified: true,
      isSuspended: true,
      suspendedReason: true,
      createdAt: true,
      orders: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          payment: { select: { status: true } },
        },
      },
    },
  });

  if (!user) throw new AppError("Customer not found", 404);

  return {
    ...user,
    orders: user.orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      totalAmount: Number(o.totalAmount),
      paymentStatus: o.payment?.status ?? "PENDING",
      createdAt: o.createdAt,
    })),
  };
}

export async function updateCustomerAccountStatus(
  customerId: string,
  input: { isSuspended: boolean; reason: string },
  adminId: string
) {
  const existing = await prisma.user.findUnique({
    where: { id: customerId },
    select: { id: true, role: true, isSuspended: true },
  });
  if (!existing) throw new AppError("Customer not found", 404);
  if (existing.role === "ADMIN") {
    throw new AppError("Cannot suspend an administrator account", 400);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id: customerId },
      data: {
        isSuspended: input.isSuspended,
        suspendedReason: input.isSuspended ? input.reason : null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        isSuspended: true,
        suspendedReason: true,
      },
    });

    if (input.isSuspended) {
      await tx.refreshToken.updateMany({
        where: { userId: customerId, revoked: false },
        data: { revoked: true },
      });
    }

    return u;
  });

  await logAdminAction({
    adminId,
    action: input.isSuspended ? "CUSTOMER_SUSPENDED" : "CUSTOMER_REACTIVATED",
    entityType: "CUSTOMER",
    entityId: customerId,
    reason: input.reason,
    beforeValue: { isSuspended: existing.isSuspended },
    afterValue: { isSuspended: input.isSuspended },
  });

  return updated;
}

// ============================================================================
// 7. HOMEPAGE CONTENT MANAGEMENT
// ============================================================================
export async function getPublicHomepageSections() {
  const cached = publicCache.get<any[]>("homepage:public");
  if (cached) return cached;

  const now = new Date();
  const sections = await prisma.homepageSection.findMany({
    where: {
      isActive: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  publicCache.set("homepage:public", sections, 2 * 60 * 1000);
  return sections;
}

export async function getAdminHomepageSections() {
  return prisma.homepageSection.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

export async function createHomepageSection(
  data: {
    type: string;
    title: string;
    subtitle?: string | null | undefined;
    ctaText?: string | null | undefined;
    ctaLink?: string | null | undefined;
    imageUrl?: string | null | undefined;
    categorySlug?: string | null | undefined;
    sortOrder: number;
    isActive: boolean;
    startsAt?: string | null | undefined;
    endsAt?: string | null | undefined;
  },
  adminId: string
) {
  const created = await prisma.homepageSection.create({
    data: {
      type: data.type,
      title: data.title,
      subtitle: data.subtitle ?? null,
      ctaText: data.ctaText ?? null,
      ctaLink: data.ctaLink ?? null,
      imageUrl: data.imageUrl ?? null,
      categorySlug: data.categorySlug ?? null,
      sortOrder: data.sortOrder,
      isActive: data.isActive,
      startsAt: data.startsAt ? new Date(data.startsAt) : null,
      endsAt: data.endsAt ? new Date(data.endsAt) : null,
    },
  });

  await logAdminAction({
    adminId,
    action: "HOMEPAGE_SECTION_CREATED",
    entityType: "HOMEPAGE",
    entityId: created.id,
    afterValue: { type: created.type, title: created.title, isActive: created.isActive },
  });

  publicCache.invalidatePrefix("homepage:");
  return created;
}

export async function updateHomepageSection(
  sectionId: string,
  data: {
    type: string;
    title: string;
    subtitle?: string | null | undefined;
    ctaText?: string | null | undefined;
    ctaLink?: string | null | undefined;
    imageUrl?: string | null | undefined;
    categorySlug?: string | null | undefined;
    sortOrder: number;
    isActive: boolean;
    startsAt?: string | null | undefined;
    endsAt?: string | null | undefined;
  },
  adminId: string
) {
  const existing = await prisma.homepageSection.findUnique({ where: { id: sectionId } });
  if (!existing) throw new AppError("Homepage section not found", 404);

  const updated = await prisma.homepageSection.update({
    where: { id: sectionId },
    data: {
      type: data.type,
      title: data.title,
      subtitle: data.subtitle ?? null,
      ctaText: data.ctaText ?? null,
      ctaLink: data.ctaLink ?? null,
      imageUrl: data.imageUrl ?? null,
      categorySlug: data.categorySlug ?? null,
      sortOrder: data.sortOrder,
      isActive: data.isActive,
      startsAt: data.startsAt ? new Date(data.startsAt) : null,
      endsAt: data.endsAt ? new Date(data.endsAt) : null,
    },
  });

  await logAdminAction({
    adminId,
    action: "HOMEPAGE_SECTION_UPDATED",
    entityType: "HOMEPAGE",
    entityId: sectionId,
    beforeValue: { title: existing.title, isActive: existing.isActive },
    afterValue: { title: updated.title, isActive: updated.isActive },
  });

  publicCache.invalidatePrefix("homepage:");
  return updated;
}

export async function deleteHomepageSection(sectionId: string, adminId: string) {
  const existing = await prisma.homepageSection.findUnique({ where: { id: sectionId } });
  if (!existing) throw new AppError("Homepage section not found", 404);

  await prisma.homepageSection.delete({ where: { id: sectionId } });

  await logAdminAction({
    adminId,
    action: "HOMEPAGE_SECTION_DELETED",
    entityType: "HOMEPAGE",
    entityId: sectionId,
    beforeValue: { title: existing.title, type: existing.type },
  });

  publicCache.invalidatePrefix("homepage:");
}
