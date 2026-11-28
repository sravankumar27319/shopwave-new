import { z } from "zod";

const SORT_VALUES = [
  "newest",
  "price_asc",
  "price_desc",
  "rating",
  "popularity",
] as const;

export const getProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(48).optional().default(12),
  category: z.string().trim().optional(),
  search: z.string().trim().max(100).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  inStock: z.enum(["true", "false", "1", "0"]).optional(),
  sortBy: z.enum(SORT_VALUES).optional(),
  sort: z.enum(SORT_VALUES).optional(),
});

export const createProductSchema = z.object({
  name: z.string().min(2, { message: "Product name must be at least 2 characters" }),
  categoryId: z.string().min(1, { message: "Category is required" }),
  description: z.string().optional(),
  price: z.coerce.number().positive({ message: "Price must be greater than 0" }),
  originalPrice: z.coerce.number().positive().optional(),
  badge: z.string().optional().nullable(),
  colors: z.array(z.string()).optional().default([]),
  sizes: z.array(z.string()).optional().default([]),
  features: z.array(z.string()).optional().default([]),
  stock: z.coerce.number().int().min(0).optional().default(0),
  sku: z.string().min(2, { message: "SKU is required" }),
});

export const reorderImagesSchema = z.object({
  imageIds: z
    .array(z.string().min(1))
    .min(1, { message: "At least one image ID is required" }),
});
