import { z } from "zod";

export const createStaffSchema = z.object({
  email: z.string().email("A valid email is required").toLowerCase().trim(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  firstName: z.string().min(1, "First name is required").trim(),
  lastName: z.string().min(1, "Last name is required").trim(),
  phone: z.string().trim().optional(),
  designation: z.string().trim().optional(),
  department: z.string().trim().optional(),
  roleName: z.string().min(1, "roleName is required (e.g. MANAGER, SUPPORT)").trim(),
});

export const updateStaffSchema = z
  .object({
    firstName: z.string().min(1).trim().optional(),
    lastName: z.string().min(1).trim().optional(),
    phone: z.string().trim().optional(),
    designation: z.string().trim().optional(),
    department: z.string().trim().optional(),
    roleName: z.string().min(1).trim().optional(), // reassigns the staff member's role if provided
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const staffIdParamSchema = z.object({
  id: z.string().uuid("Invalid staff id"),
});

export const listStaffQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  department: z.string().trim().optional(),
  roleName: z.string().trim().optional(),
});