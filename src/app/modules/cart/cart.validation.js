import { z } from "zod";

export const addCartItemSchema = z.object({
  variantId: z.string().uuid("Invalid variant id"),
  quantity: z.coerce.number().int().positive("Quantity must be a positive integer"),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().nonnegative("Quantity must be zero or a positive integer"),
});

export const cartItemIdParamSchema = z.object({
  itemId: z.string().uuid("Invalid cart item id"),
});

export const checkoutCartSchema = z.object({
  shippingAddress: z.string().min(1, "Shipping address is required").trim(),
  notes: z.string().trim().optional(),
});