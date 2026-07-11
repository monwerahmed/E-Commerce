import rateLimit from "express-rate-limit";

/**
 * Applied only to /auth/login and /auth/register (see auth.routes.js) —
 * these are the two endpoints an attacker would brute-force (credential
 * stuffing on login, mass account creation on register). Every other
 * route is already behind `authenticate`, which a valid-looking flood of
 * requests can't get past without a real token, so rate limiting there
 * would mostly just annoy legitimate users under normal traffic spikes.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many attempts from this IP. Please try again in 15 minutes.",
    errors: [],
  },
});