/**
 * Returns true if `userRoles` (the caller's roles) includes one with a
 * strictly higher rank than `targetRank`.
 *
 * Used two ways:
 *  - rbac.middleware.js doesn't currently need this at the route-gate
 *    level (it's checked inside staff.service.js instead, so it can't be
 *    bypassed by hitting the service a different way), but it's exported
 *    from here so any future middleware can reuse the same logic.
 *  - staff.service.js uses it directly for "can this caller create/edit
 *    a staff member holding this role rank?"
 */
export const getHighestRank = (userRoles = []) => Math.max(0, ...userRoles.map((r) => r.rank));

export const hasHigherRank = (userRoles, targetRank) => getHighestRank(userRoles) > targetRank;

export const hasRole = (userRoles = [], roleName) => userRoles.some((r) => r.name === roleName);