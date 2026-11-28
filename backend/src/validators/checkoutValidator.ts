import { z } from "zod";

export const checkoutSchema = z.object({
  addressId: z.string().min(1, { message: "Delivery address ID is required" }),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
  discountCode: z.string().trim().max(32).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .optional(),
});

export const returnRequestSchema = z.object({
  reason: z.string().trim().min(5, { message: "Please provide a return reason (min 5 chars)" }).max(500),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
