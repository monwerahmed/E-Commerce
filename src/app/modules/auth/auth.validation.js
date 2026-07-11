import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email("A valid email is required").toLowerCase().trim(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  firstName: z.string().min(1, "First name is required").trim(),
  lastName: z.string().min(1, "Last name is required").trim(),
  phone: z.string().trim().optional(),
});

export const loginSchema = z.object({
  email: z.string().email("A valid email is required").toLowerCase().trim(),
  password: z.string().min(1, "Password is required"),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

export const verifyEmailQuerySchema = z.object({
  token: z.string().min(1, "token is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("A valid email is required").toLowerCase().trim(),
});

export const resetPasswordQuerySchema = z.object({
  token: z.string().min(1, "Token is required"),
});

export const resetPasswordBodySchema = z.object({
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
});