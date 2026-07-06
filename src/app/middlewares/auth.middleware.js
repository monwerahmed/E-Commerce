import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { verifyAccessToken } from "../utils/jwt.js";

/**
 * Verifies the `Authorization: Bearer <token>` header and attaches the
 * decoded payload to `req.user`. Must run before rbac.middleware.js on
 * any protected route.
 *
 * req.user shape:
 *   Customer -> { sub, email, userType: "CUSTOMER" }
 *   Staff    -> { sub, email, userType: "STAFF", staffId, role }
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  //console.log("hello : ",authHeader);

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "Access token is missing or malformed");
  }

  const token = authHeader.split(" ")[1];
  //console.log(token);

  try {
    const decoded = verifyAccessToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      throw new ApiError(401, "Access token has expired");
    }
    throw new ApiError(401, "Invalid access token");
  }
});

/**
 * Like `authenticate`, but does not fail when no token is present.
 * Useful for routes that behave differently for logged-in vs anonymous
 * users (not currently used by auth/users, kept here for future modules
 * like public product listing with personalized pricing, etc.)
 */
export const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next();
  }

  const token = authHeader.split(" ")[1];

  try {
    req.user = verifyAccessToken(token);
  } catch {
    // Silently ignore invalid tokens for optional auth
  }

  next();
});