import { z } from "zod";

export const batchAvailabilitySchema = z.object({
  productIds: z
    .array(z.string().min(1))
    .min(1, { message: "At least one productId is required" })
    .max(50, { message: "Cannot check more than 50 products at once" }),
});

export const adminInventoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().trim().optional(),
  filter: z
    .enum(["all", "available", "low_stock", "out_of_stock"])
    .optional()
    .default("all"),
});

export const adjustInventorySchema = z.object({
  type: z.enum(["RESTOCK", "ADJUSTMENT", "DAMAGED", "RETURN", "THRESHOLD"]),
  quantity: z.coerce.number().int().optional(),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).optional(),
  reason: z.string().trim().min(2, { message: "Reason is required" }).max(255),
});
