import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { checkPermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validation.middleware.js";
import { upsertSettingSchema, settingKeyParamSchema } from "./settings.validation.js";
import * as settingsController from "./settings.controller.js";

const router = Router();

router.use(authenticate);

router.get("/", checkPermission("SETTINGS", "READ"), settingsController.listSettings);

router.get(
  "/:key",
  validate(settingKeyParamSchema, "params"),
  checkPermission("SETTINGS", "READ"),
  settingsController.getSettingByKey
);

router.put(
  "/:key",
  validate(settingKeyParamSchema, "params"),
  checkPermission("SETTINGS", "UPDATE"),
  validate(upsertSettingSchema),
  settingsController.upsertSetting
);

router.delete(
  "/:key",
  validate(settingKeyParamSchema, "params"),
  checkPermission("SETTINGS", "DELETE"),
  settingsController.deleteSetting
);

export default router;