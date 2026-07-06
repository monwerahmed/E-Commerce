import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { checkPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import {
  createProductSchema,
  updateProductSchema,
  createVariantSchema,
  updateVariantSchema,
  productIdParamSchema,
  variantIdParamSchema,
  listProductsQuerySchema,
} from "./products.validation.js";
import * as productsController from "./products.controller.js";

const router = Router();

// Public: storefront browsing needs no login.
router.get("/", validate(listProductsQuerySchema, "query"), productsController.listProducts);
router.get("/slug/:slug", productsController.getProductBySlug);
router.get("/:id", validate(productIdParamSchema, "params"), productsController.getProductById);

// Everything below mutates data — staff only, gated by PRODUCT permission.
router.post(
  "/",
  authenticate,
  checkPermission("PRODUCT", "CREATE"),
  validate(createProductSchema),
  productsController.createProduct
);

router.patch(
  "/:id",
  authenticate,
  validate(productIdParamSchema, "params"),
  checkPermission("PRODUCT", "UPDATE"),
  validate(updateProductSchema),
  productsController.updateProduct
);

router.delete(
  "/:id",
  authenticate,
  validate(productIdParamSchema, "params"),
  checkPermission("PRODUCT", "DELETE"),
  productsController.deactivateProduct
);

// Variant sub-resource — same PRODUCT permission, since the schema has no separate VARIANT resource.
router.post(
  "/:id/variants",
  authenticate,
  validate(productIdParamSchema, "params"),
  checkPermission("PRODUCT", "UPDATE"),
  validate(createVariantSchema),
  productsController.addVariant
);

router.patch(
  "/:id/variants/:variantId",
  authenticate,
  validate(variantIdParamSchema, "params"),
  checkPermission("PRODUCT", "UPDATE"),
  validate(updateVariantSchema),
  productsController.updateVariant
);

router.delete(
  "/:id/variants/:variantId",
  authenticate,
  validate(variantIdParamSchema, "params"),
  checkPermission("PRODUCT", "UPDATE"),
  productsController.deactivateVariant
);

export default router;