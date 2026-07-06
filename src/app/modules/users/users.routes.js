import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { checkPermission, selfOrPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import {
  updateUserSchema,
  userIdParamSchema,
  listUsersQuerySchema,
} from "./users.validation.js";
import * as usersController from "./users.controller.js";

const router = Router();

// Every route below requires a valid access token
router.use(authenticate);

// Staff with USER:READ permission only (customers can't list all users)
router.get(
  "/",
  checkPermission("USER", "READ"),
  validate(listUsersQuerySchema, "query"),
  usersController.listUsers
);

// A user can read their own record; staff need USER:READ for anyone else's
router.get(
  "/:id",
  validate(userIdParamSchema, "params"),
  selfOrPermission("USER", "READ"),
  usersController.getUserById
);

// A user can update their own record; staff need USER:UPDATE for anyone else's
router.patch(
  "/:id",
  validate(userIdParamSchema, "params"),
  selfOrPermission("USER", "UPDATE"),
  validate(updateUserSchema, "body"),
  usersController.updateUser
);

// Deactivation is staff-only (USER:DELETE / MANAGE) — no self-service
router.delete(
  "/:id",
  validate(userIdParamSchema, "params"),
  checkPermission("USER", "DELETE"),
  usersController.deactivateUser
);

export default router;