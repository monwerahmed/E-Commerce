import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { checkPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import {
  createPaymentSchema,
  refundPaymentSchema,
  paymentIdParamSchema,
  listPaymentsQuerySchema,
} from "./payments.validation.js";
import * as paymentsController from "./payments.controller.js";

const router = Router();

// Every payment route requires authentication.
router.use(authenticate);

router.post(
  "/",
  checkPermission("PAYMENT", "CREATE"),
  validate(createPaymentSchema),
  paymentsController.createPayment
);

router.get(
  "/",
  checkPermission("PAYMENT", "READ"),
  validate(listPaymentsQuerySchema, "query"),
  paymentsController.listPayments
);

router.get(
  "/:id",
  validate(paymentIdParamSchema, "params"),
  checkPermission("PAYMENT", "READ"),
  paymentsController.getPaymentById
);

// Refunds are staff-only in practice: the CUSTOMER role is seeded with
// PAYMENT: ["CREATE", "READ"], no UPDATE, so this 403s for customers by
// permission grant alone — no extra ownership carve-out needed here.
router.post(
  "/:id/refund",
  validate(paymentIdParamSchema, "params"),
  checkPermission("PAYMENT", "UPDATE"),
  validate(refundPaymentSchema),
  paymentsController.refundPayment
);

export default router;