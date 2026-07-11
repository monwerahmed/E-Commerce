import { z } from "zod";

export const upsertSettingSchema = z.object({
  value: z.any(), // SystemSetting.value is a Json column — deliberately unconstrained, shape depends on the key
  category: z.string().min(1, "Category is required").trim(),
  description: z.string().trim().optional(),
});

export const settingKeyParamSchema = z.object({
  key: z.string().min(1, "Invalid setting key"),
});