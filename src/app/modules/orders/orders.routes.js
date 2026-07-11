import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { checkPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import {
  createOrderSchema,
  updateOrderStatusSchema,
  cancelOrderSchema,
  orderIdParamSchema,
  listOrdersQuerySchema,
} from "./orders.validation.js";
import * as ordersController from "./orders.controller.js";

const router = Router();

// Every order route requires authentication — no anonymous checkout or order lookup.
router.use(authenticate);

router.post(
  "/",
  checkPermission("ORDER", "CREATE"),
  validate(createOrderSchema),
  ordersController.createOrder
);

router.get(
  "/",
  checkPermission("ORDER", "READ"),
  validate(listOrdersQuerySchema, "query"),
  ordersController.listOrders
);

router.get(
  "/:id",
  validate(orderIdParamSchema, "params"),
  checkPermission("ORDER", "READ"),
  ordersController.getOrderById
);

// Customer self-service cancellation — no ORDER:UPDATE permission required,
// ownership + status-window checks happen inside orders.service.js instead.
router.post(
  "/:id/cancel",
  validate(orderIdParamSchema, "params"),
  validate(cancelOrderSchema),
  ordersController.cancelOwnOrder
);

// Staff-only general status transition (any FSM-legal move) — requires ORDER:UPDATE.
router.patch(
  "/:id/status",
  validate(orderIdParamSchema, "params"),
  checkPermission("ORDER", "UPDATE"),
  validate(updateOrderStatusSchema),
  ordersController.updateOrderStatus
);

export default router;