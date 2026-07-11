import prisma from "../config/database.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getCachedPermission, setCachedPermission } from "../utils/permissionCache.js";
import { hasHigherRank } from "../utils/roleHierarchy.js";

// Re-exported so existing imports of `hasHigherRank` from this file keep working;
// the implementation now lives in utils/roleHierarchy.js so services (e.g.
// staff.service.js) can use it without importing a middleware file.
export { hasHigherRank };

/**
 * Restricts a route to users holding one of the given role names.
 * Coarse-grained — use for endpoints that should only ever be touched by
 * a specific role tier, regardless of granular permissions (e.g. staff
 * creation staying OWNER/ADMIN-only).
 *
 * req.user.roles is an array (a user can hold more than one role):
 *   [{ id, name, rank }, ...]
 *
 * Usage: router.post("/staff", authenticate, requireRole("OWNER", "ADMIN"), ...)
 */
export const requireRole = (...roleNames) =>
  asyncHandler(async (req, _res, next) => {
    if (!req.user) throw new ApiError(401, "Authentication required");

    const hasRole = req.user.roles?.some((r) => roleNames.includes(r.name));
    if (!hasRole) {
      throw new ApiError(403, "You do not have the required role for this action");
    }

    next();
  });

/**
 * Fine-grained permission check against the `RolePermission` table.
 *
 * A user can hold multiple roles, so this merges grants across all of
 * them — access is allowed if ANY assigned role grants the action (or
 * MANAGE) on the resource. OWNER always passes without a DB/cache lookup,
 * since it's seeded with MANAGE on everything anyway.
 *
 * Each role's grant is cached independently (see utils/permissionCache.js)
 * for PERMISSION_CACHE_TTL_MS (default 60s). If you need a permission
 * change to take effect immediately rather than waiting out the TTL, call
 * `invalidatePermissionCache(roleId)` from wherever roles get updated.
 *
 * Usage: router.get("/", authenticate, checkPermission("USER", "READ"), ...)
 */
export const checkPermission = (resource, action) =>
  asyncHandler(async (req, _res, next) => {
    if (!req.user) throw new ApiError(401, "Authentication required");

    const roles = req.user.roles || [];

   // console.log("roles : ",roles);

    if (roles.some((r) => r.name === "OWNER")) {
      return next();
    }

    for (const role of roles) {
      let actions = getCachedPermission(role.id, resource);

      if (actions === undefined) {
        const permission = await prisma.rolePermission.findUnique({
          where: { roleId_resource: { roleId: role.id, resource } },
        });
        actions = permission?.actions ?? null;
        setCachedPermission(role.id, resource, actions);
      }

      if (actions?.includes(action) || actions?.includes("MANAGE")) {
        return next();
      }
    }

    throw new ApiError(403, `You do not have '${action}' permission on '${resource}'`);
  });

/**
 * Allows the request through if the caller is acting on their own record
 * (req.params.id === req.user.sub), otherwise falls back to a normal
 * checkPermission check.
 *
 * Usage: router.patch("/:id", authenticate, selfOrPermission("USER", "UPDATE"), ...)
 */
export const selfOrPermission = (resource, action) => {
  const permissionCheck = checkPermission(resource, action);

  return asyncHandler(async (req, res, next) => {
    if (req.user?.sub === req.params.id) {
      return next();
    }
    return permissionCheck(req, res, next);
  });
};