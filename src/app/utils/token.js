import { randomBytes } from "crypto";

/** 64 hex chars (32 random bytes) — used for email verification and password reset tokens. */
export const generateSecureToken = () => randomBytes(32).toString("hex");