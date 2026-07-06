import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { checkPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import {
  createCategorySchema,
  updateCategorySchema,
  categoryIdParamSchema,
} from "./categories.validation.js";
import * as categoriesController from "./categories.controller.js";

const router = Router();

// Public: anyone browsing the storefront can see the category tree — no login required.
router.get("/tree", categoriesController.getTree);
router.get("/:id", validate(categoryIdParamSchema, "params"), categoriesController.getCategoryById);
//router.get("/slug/:slug", validate(categoryIdParamSchema, "params"), categoriesController.getCategoryById);

// Everything below mutates data — staff only, gated by CATEGORY permission.
router.post(
  "/",
  authenticate,
  checkPermission("CATEGORY", "CREATE"),
  validate(createCategorySchema),
  categoriesController.createCategory
);

router.patch(
  "/:id",
  authenticate,
  validate(categoryIdParamSchema, "params"),
  checkPermission("CATEGORY", "UPDATE"),
  validate(updateCategorySchema),
  categoriesController.updateCategory
);

router.delete(
  "/:id",
  authenticate,
  validate(categoryIdParamSchema, "params"),
  checkPermission("CATEGORY", "DELETE"),
  categoriesController.deactivateCategory
);

export default router;