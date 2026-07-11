import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { checkPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import {
  createRoleSchema,
  updateRolePermissionsSchema,
  roleIdParamSchema,
} from "./roles.validation.js";
import * as rolesController from "./roles.controller.js";

const router = Router();

router.use(authenticate);

// ADMIN is seeded with ROLE: ["READ"] only; OWNER has ROLE: ["MANAGE"] — so
// list/get work for both, but create/update-permissions/delete are OWNER-only
// purely through the permission grant, no extra role check needed here.
router.get("/", checkPermission("ROLE", "READ"), rolesController.listRoles);
router.get("/:id", validate(roleIdParamSchema, "params"), checkPermission("ROLE", "READ"), rolesController.getRoleById);

router.post("/", checkPermission("ROLE", "CREATE"), validate(createRoleSchema), rolesController.createRole);

router.put(
  "/:id/permissions",
  validate(roleIdParamSchema, "params"),
  checkPermission("ROLE", "UPDATE"),
  validate(updateRolePermissionsSchema),
  rolesController.updateRolePermissions
);

router.delete(
  "/:id",
  validate(roleIdParamSchema, "params"),
  checkPermission("ROLE", "DELETE"),
  rolesController.deleteRole
);

export default router;