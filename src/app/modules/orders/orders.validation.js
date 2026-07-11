import { z } from "zod";

const orderItemInputSchema = z.object({
  variantId: z.string().uuid("Invalid variant id"),
  quantity: z.coerce.number().int().positive("Quantity must be a positive integer"),
});

export const createOrderSchema = z.object({
  items: z.array(orderItemInputSchema).min(1, "At least one item is required"),
  shippingAddress: z.string().min(1, "Shipping address is required").trim(),
  notes: z.string().trim().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "REFUNDED",
    "FAILED",
  ]),
  note: z.string().trim().optional(),
});

export const cancelOrderSchema = z.object({
  note: z.string().trim().optional(),
});

export const orderIdParamSchema = z.object({
  id: z.string().uuid("Invalid order id"),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z
    .enum(["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED", "FAILED"])
    .optional(),
  // Only honored for staff — customers are always scoped to their own orders regardless of this param (see orders.service.js).
  customerId: z.string().uuid().optional(),
});