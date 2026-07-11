import { z } from "zod";

const RESOURCES = [
  "USER", "STAFF", "PRODUCT", "CATEGORY", "ORDER",
  "PAYMENT", "DELIVERY", "REVIEW", "CART", "SETTINGS", "ROLE",
];
const ACTIONS = ["CREATE", "READ", "UPDATE", "DELETE", "MANAGE"];

export const createRoleSchema = z.object({
  name: z.string().min(1, "Name is required").trim().toUpperCase(),
  rank: z.coerce.number().int().min(1).max(99, "Rank must be between 1 and 99 (0 and 100 are reserved for CUSTOMER/OWNER)"),
  description: z.string().trim().optional(),
});

export const updateRolePermissionsSchema = z.object({
  // Full-replace semantics: this list becomes the role's ENTIRE grant set.
  permissions: z
    .array(
      z.object({
        resource: z.enum(RESOURCES),
        actions: z.array(z.enum(ACTIONS)).min(1),
      })
    )
    .min(1, "At least one resource grant is required"),
});

export const roleIdParamSchema = z.object({
  id: z.string().uuid("Invalid role id"),
});