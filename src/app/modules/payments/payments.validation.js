import { z } from "zod";

export const createPaymentSchema = z.object({
  orderId: z.string().uuid("Invalid order id"),
  provider: z.string().trim().default("MOCK"),
  cardNumber: z
    .string()
    .trim()
    .regex(/^\d{12,19}$/, "cardNumber must be 12-19 digits (this is a mock gateway, use any test number)"),
});

export const refundPaymentSchema = z.object({
  note: z.string().trim().optional(),
});

export const paymentIdParamSchema = z.object({
  id: z.string().uuid("Invalid payment id"),
});

export const listPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(["PENDING", "COMPLETED", "FAILED", "REFUNDED"]).optional(),
  orderId: z.string().uuid().optional(),
});