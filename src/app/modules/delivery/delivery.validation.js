import { z } from "zod";
import { DELIVERY_STATUSES } from "./deliveryStateMachine.js";

export const createDeliverySchema = z.object({
  orderId: z.string().uuid("Invalid order id"),
  address: z.string().min(1, "Address is required").trim(),
  carrier: z.string().trim().optional(),
  trackingNumber: z.string().trim().optional(),
  estimatedDelivery: z.coerce.date().optional(),
  notes: z.string().trim().optional(),
});

export const updateDeliverySchema = z
  .object({
    status: z.enum(DELIVERY_STATUSES).optional(),
    carrier: z.string().trim().optional(),
    trackingNumber: z.string().trim().optional(),
    estimatedDelivery: z.coerce.date().optional(),
    notes: z.string().trim().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const deliveryIdParamSchema = z.object({
  id: z.string().uuid("Invalid delivery id"),
});

export const listDeliveriesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(DELIVERY_STATUSES).optional(),
});