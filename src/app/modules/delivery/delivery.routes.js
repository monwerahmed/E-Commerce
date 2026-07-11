import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { checkPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import {
  createDeliverySchema,
  updateDeliverySchema,
  deliveryIdParamSchema,
  listDeliveriesQuerySchema,
} from "./delivery.validation.js";
import * as deliveryController from "./delivery.controller.js";

const router = Router();

router.use(authenticate);

router.post(
  "/",
  checkPermission("DELIVERY", "CREATE"),
  validate(createDeliverySchema),
  deliveryController.createDelivery
);

router.get(
  "/",
  checkPermission("DELIVERY", "READ"),
  validate(listDeliveriesQuerySchema, "query"),
  deliveryController.listDeliveries
);

router.get(
  "/:id",
  validate(deliveryIdParamSchema, "params"),
  checkPermission("DELIVERY", "READ"),
  deliveryController.getDeliveryById
);

router.patch(
  "/:id",
  validate(deliveryIdParamSchema, "params"),
  checkPermission("DELIVERY", "UPDATE"),
  validate(updateDeliverySchema),
  deliveryController.updateDelivery
);

export default router;