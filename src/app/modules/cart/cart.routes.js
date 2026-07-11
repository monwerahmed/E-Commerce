import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { checkPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import ApiError from "../../utils/ApiError.js";
import {
  addCartItemSchema,
  updateCartItemSchema,
  cartItemIdParamSchema,
  checkoutCartSchema,
} from "./cart.validation.js";
import * as cartController from "./cart.controller.js";

const router = Router();

router.use(authenticate);

/**
 * Carts only exist for customers (Cart.customerId is a required FK to
 * Customer) — a staff account has no customerId in its JWT payload at
 * all. Guarding here up front gives a clear 403 instead of cart.service.js
 * failing confusingly on `customerId: undefined`.
 */
router.use((req, _res, next) => {
  if (req.user.userType !== "CUSTOMER") {
    return next(new ApiError(403, "Only customer accounts have a cart"));
  }
  next();
});

router.get("/", checkPermission("CART", "READ"), cartController.getCart);

router.post("/items", checkPermission("CART", "CREATE"), validate(addCartItemSchema), cartController.addItem);

router.patch(
  "/items/:itemId",
  validate(cartItemIdParamSchema, "params"),
  checkPermission("CART", "UPDATE"),
  validate(updateCartItemSchema),
  cartController.updateItem
);

router.delete(
  "/items/:itemId",
  validate(cartItemIdParamSchema, "params"),
  checkPermission("CART", "DELETE"),
  cartController.removeItem
);

router.delete("/", checkPermission("CART", "DELETE"), cartController.clearCart);

// Gated on ORDER:CREATE, not CART:*, since the dominant effect is placing an order.
router.post(
  "/checkout",
  checkPermission("ORDER", "CREATE"),
  validate(checkoutCartSchema),
  cartController.checkout
);

export default router;