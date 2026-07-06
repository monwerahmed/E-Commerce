import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRole, checkPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import {
  createStaffSchema,
  updateStaffSchema,
  staffIdParamSchema,
  listStaffQuerySchema,
} from "./staff.validation.js";
import * as staffController from "./staff.controller.js";

const router = Router();

// Every staff route requires authentication — there is no public staff data.
router.use(authenticate);

router.get(
  "/",
  checkPermission("STAFF", "READ"),
  validate(listStaffQuerySchema, "query"),
  staffController.listStaff
);

router.get(
  "/:id",
  validate(staffIdParamSchema, "params"),
  checkPermission("STAFF", "READ"),
  staffController.getStaffById
);

// Coarse gate (only OWNER/ADMIN even attempt this) + fine-grained STAFF:CREATE permission.
// The actual rank hierarchy ("ADMIN can create MANAGER but not another ADMIN") is enforced
// inside staff.service.js so it can't be bypassed by adding a different route later.
router.post(
  "/",
  requireRole("OWNER", "ADMIN"),
  checkPermission("STAFF", "CREATE"),
  validate(createStaffSchema),
  staffController.createStaff
);

router.patch(
  "/:id",
  requireRole("OWNER", "ADMIN"),
  validate(staffIdParamSchema, "params"),
  checkPermission("STAFF", "UPDATE"),
  validate(updateStaffSchema),
  staffController.updateStaff
);

router.delete(
  "/:id",
  requireRole("OWNER", "ADMIN"),
  validate(staffIdParamSchema, "params"),
  checkPermission("STAFF", "DELETE"),
  staffController.deactivateStaff
);

export default router;