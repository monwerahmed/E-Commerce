import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { verifyAccessToken } from "../utils/jwt.js";
import prisma from "../config/database.js";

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

 // console.log("hello : ",authHeader);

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


// export const authenticate = asyncHandler(async (req, _res, next) => {
//   const authHeader = req.headers.authorization;

//   if (!authHeader || !authHeader.startsWith("Bearer ")) {
//     throw new ApiError(401, "Access token is missing or malformed");
//   }

//   const token = authHeader.split(" ")[1];

//   try {
//     const decoded = verifyAccessToken(token);
//     // decoded should look like: { sub: "user_id", tokenVersion: 1, userType: "CUSTOMER", customerId: "..." }

//     // OPTIMIZATION: Select ONLY the strict values required for security checking.
//     // This bypasses deep relational joins entirely.
//     const userValidation = await prisma.user.findUnique({
//       where: { id: decoded.sub || decoded.id },
//       select: { tokenVersion: true, isActive: true }
//     });

//     if (!userValidation) {
//       throw new ApiError(401, "The user belonging to this token no longer exists");
//     }

//     if (userValidation.isActive !== "ACTIVE") {
//       throw new ApiError(403, "This account is no longer active");
//     }

//     // THE VERSION CHECK: If the token version is older than the DB version, deny entry.
//     if (decoded.tokenVersion !== userValidation.tokenVersion) {
//       throw new ApiError(401, "Session expired due to a new login or logout. Please log in again.");
//     }

//     // Pass the decoded payload down to your controllers. 
//     // Ensure buildTokenPayload embeds essential properties like 'customerId' and 'userType' 
//     // inside the JWT so your services (like OrderService) don't have to fetch the user again.
//     req.user = decoded;
//     next();
//   } catch (error) {
//     console.error("JWT Verification Error Log:", error);
//     if (error.name === "TokenExpiredError") {
//       throw new ApiError(401, "Access token has expired");
//     }
//     throw new ApiError(401, "Invalid access token");
//   }
// });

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