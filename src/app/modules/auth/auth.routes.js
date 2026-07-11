import { Router } from "express";
import { validate } from "../../middlewares/validation.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authRateLimiter } from "../../middlewares/rateLimit.middleware.js";
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  verifyEmailQuerySchema,
  forgotPasswordSchema,
  resetPasswordBodySchema,
  resetPasswordQuerySchema
} from "./auth.validation.js";
import * as authController from "./auth.controller.js";

const router = Router();

// Rate limited: the two endpoints an attacker would actually brute-force.
router.post("/register", authRateLimiter, validate(registerSchema), authController.register);
router.post("/login", authRateLimiter, validate(loginSchema), authController.login);

router.get("/refresh-token", authController.refresh);
router.get("/me", authenticate, authController.me);
router.post("/logout", authenticate, authController.logout);

router.get("/verify-email", validate(verifyEmailQuerySchema, "query"), authController.verifyEmail);
router.post("/resend-verification", authenticate, authController.resendVerification);

router.post(
  "/forgot-password",
  authRateLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);
router.post(
  "/reset-password",
  validate(resetPasswordQuerySchema, "query"), 
  validate(resetPasswordBodySchema, "body"),   
  authController.resetPassword
);

export default router;