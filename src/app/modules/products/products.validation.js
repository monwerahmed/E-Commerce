import { z } from "zod";

const variantInputSchema = z.object({
  sku: z.string().min(1, "SKU is required").trim(),
  size: z.string().trim().optional(),
  color: z.string().trim().optional(),
  stock: z.coerce.number().int().min(0).default(0),
  price: z.coerce.number().int().positive("Price must be a positive integer (cents)"),
  comparePrice: z.coerce.number().int().positive().optional(),
  cost: z.coerce.number().int().positive().optional(),
  weight: z.coerce.number().int().positive().optional(),
});

export const createProductSchema = z.object({
  name: z.string().min(1, "Name is required").trim(),
  slug: z.string().trim().optional(), // auto-generated from name if omitted
  description: z.string().trim().optional(),
  categoryId: z.string().uuid("Invalid category id").optional(),
  images: z.array(z.string().url("Each image must be a valid URL")).optional(),
  isFeatured: z.boolean().optional(),
  variants: z.array(variantInputSchema).min(1, "At least one variant is required"),
});

export const updateProductSchema = z
  .object({
    name: z.string().min(1).trim().optional(),
    description: z.string().trim().optional(),
    categoryId: z.string().uuid("Invalid category id").nullable().optional(),
    images: z.array(z.string().url()).optional(),
    isActive: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const createVariantSchema = variantInputSchema;

export const updateVariantSchema = z
  .object({
    size: z.string().trim().optional(),
    color: z.string().trim().optional(),
    stock: z.coerce.number().int().min(0).optional(),
    price: z.coerce.number().int().positive().optional(),
    comparePrice: z.coerce.number().int().positive().optional(),
    cost: z.coerce.number().int().positive().optional(),
    weight: z.coerce.number().int().positive().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const productIdParamSchema = z.object({
  id: z.string().uuid("Invalid product id"),
});

export const variantIdParamSchema = z.object({
  id: z.string().uuid("Invalid product id"),
  variantId: z.string().uuid("Invalid variant id"),
});

export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  categoryId: z.string().uuid().optional(),
  includeSubcategories: z.coerce.boolean().default(false),
  search: z.string().trim().optional(),
  isFeatured: z.coerce.boolean().optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().positive().optional(),
});