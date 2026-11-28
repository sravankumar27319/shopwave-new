import { z } from "zod";

export const adminProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(15),
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  status: z.enum(["all", "active", "archived"]).optional().default("all"),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z
    .enum(["newest", "price_asc", "price_desc", "stock_asc", "name_asc"])
    .optional()
    .default("newest"),
});

export const adminUpdateProductSchema = z.object({
  name: z.string().trim().min(2).optional(),
  categoryId: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  price: z.coerce.number().positive().optional(),
  originalPrice: z.coerce.number().positive().optional(),
  badge: z.string().optional().nullable(),
  colors: z.array(z.string()).optional(),
  sizes: z.array(z.string()).optional(),
  features: z.array(z.string()).optional(),
  sku: z.string().trim().min(2).optional(),
  isActive: z.boolean().optional(),
});

export const adminCategorySchema = z.object({
  name: z.string().trim().min(2, { message: "Category name is required" }),
  slug: z.string().trim().optional(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable().or(z.literal("")),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
});

export const adminOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().trim().optional(),
  status: z
    .enum(["all", "PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"])
    .optional()
    .default("all"),
  paymentStatus: z
    .enum(["all", "PENDING", "SUCCESS", "FAILED", "REFUNDED"])
    .optional()
    .default("all"),
  customerId: z.string().trim().optional(),
  fromDate: z.string().trim().optional(),
  toDate: z.string().trim().optional(),
});

export const adminOrderTrackingSchema = z.object({
  trackingNumber: z.string().trim().min(2, { message: "Tracking number is required" }),
  carrier: z.string().trim().min(2, { message: "Carrier is required" }),
  note: z.string().trim().optional(),
});

export const adminPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: z
    .enum(["all", "PENDING", "SUCCESS", "FAILED", "REFUNDED"])
    .optional()
    .default("all"),
  search: z.string().trim().optional(),
});

export const adminCustomersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().trim().optional(),
  status: z.enum(["all", "active", "suspended"]).optional().default("all"),
});

export const adminCustomerStatusSchema = z.object({
  isSuspended: z.boolean(),
  reason: z.string().trim().min(3, { message: "Reason is required" }).max(255),
});

export const adminHomepageSectionSchema = z.object({
  type: z.enum(["BANNER", "PROMO", "FEATURED_CATEGORIES", "FEATURED_PRODUCTS"]),
  title: z.string().trim().min(2, { message: "Title is required" }),
  subtitle: z.string().trim().optional().nullable(),
  ctaText: z.string().trim().optional().nullable(),
  ctaLink: z.string().trim().optional().nullable(),
  imageUrl: z.string().trim().optional().nullable(),
  categorySlug: z.string().trim().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
  startsAt: z.string().datetime().optional().nullable().or(z.literal("")),
  endsAt: z.string().datetime().optional().nullable().or(z.literal("")),
});

export const adminAnalyticsQuerySchema = z.object({
  range: z.enum(["7d", "30d", "90d", "all"]).optional().default("30d"),
});

export const adminLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
  entityType: z.string().trim().optional(),
  action: z.string().trim().optional(),
  adminId: z.string().trim().optional(),
});
