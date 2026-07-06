import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().min(1, "Name is required").trim(),
  slug: z.string().trim().optional(), // auto-generated from name if omitted
  description: z.string().trim().optional(),
  parentId: z.string().uuid("Invalid parent category id").optional(),
});

export const updateCategorySchema = z
  .object({
    name: z.string().min(1).trim().optional(),
    description: z.string().trim().optional(),
    parentId: z.string().uuid("Invalid parent category id").nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const categoryIdParamSchema = z.object({
  id: z.string().uuid("Invalid category id"),
});