/**
 * Single source of truth for role definitions used by prisma/seed.js to
 * populate the `Role` and `RolePermission` tables.
 *
 * IMPORTANT — this file's role changed with the RBAC redesign:
 * Previously, auth.service.js read ROLE_PERMISSIONS at every registration
 * to write per-user UserPermission rows. Now permissions live in the
 * database on RolePermission (one row per role, shared by everyone with
 * that role), so this file is only read by prisma/seed.js, once, to
 * create those rows. auth.service.js no longer imports this file at all
 * — it just links a new user to an existing Role row via UserRole.
 *
 * `rank` drives hierarchy checks (e.g. "can an ADMIN create a MANAGER?").
 * Higher rank = more authority. Keep gaps between numbers (20s here) so
 * you can slot in a new role later without renumbering everything.
 */

export const ROLE_DEFINITIONS = [
  {
    name: "CUSTOMER",
    rank: 0,
    description: "Default role for storefront customers",
    isSystem: true, // seeded default role — cannot be deleted via the API (see roles.service.js)
    // Note: deliberately no USER grant here. Self-service view/update of a
    // customer's own profile is handled by selfOrPermission()'s bypass
    // (req.params.id === req.user.sub) in users.routes.js, which needs no
    // explicit grant. Adding USER:READ here would incorrectly also pass
    // checkPermission("USER", "READ") on GET /users (the list-all route),
    // letting any customer enumerate every user account.
    permissions: [
      { resource: "PRODUCT", actions: ["READ"] },
      { resource: "CATEGORY", actions: ["READ"] },
      { resource: "CART", actions: ["CREATE", "READ", "UPDATE", "DELETE"] },
      { resource: "ORDER", actions: ["CREATE", "READ"] },
      { resource: "PAYMENT", actions: ["CREATE", "READ"] },
      { resource: "REVIEW", actions: ["CREATE", "READ", "UPDATE"] },
    ],
  },
  {
    name: "SUPPORT",
    rank: 20,
    description: "Customer support agent — read access plus delivery status updates",
    isSystem: true, // seeded default role — cannot be deleted via the API (see roles.service.js)
    permissions: [
      { resource: "USER", actions: ["READ"] },
      { resource: "ORDER", actions: ["READ"] },
      { resource: "PAYMENT", actions: ["READ"] },
      { resource: "DELIVERY", actions: ["READ", "UPDATE"] },
      { resource: "REVIEW", actions: ["READ"] },
    ],
  },
  {
    name: "STAFF",
    rank: 40,
    description: "General warehouse/fulfillment staff",
    isSystem: true, // seeded default role — cannot be deleted via the API (see roles.service.js)
    permissions: [
      { resource: "PRODUCT", actions: ["READ"] },
      { resource: "CATEGORY", actions: ["READ"] },
      { resource: "ORDER", actions: ["READ", "UPDATE"] },
      { resource: "DELIVERY", actions: ["READ", "UPDATE"] },
      { resource: "REVIEW", actions: ["READ"] },
    ],
  },
  {
    name: "MANAGER",
    rank: 60,
    description: "Store manager — manages catalog, orders, and deliveries",
    isSystem: true, // seeded default role — cannot be deleted via the API (see roles.service.js)
    permissions: [
      { resource: "USER", actions: ["READ"] },
      { resource: "PRODUCT", actions: ["CREATE", "READ", "UPDATE"] },
      { resource: "CATEGORY", actions: ["CREATE", "READ", "UPDATE"] },
      { resource: "ORDER", actions: ["READ", "UPDATE"] },
      { resource: "PAYMENT", actions: ["READ"] },
      { resource: "DELIVERY", actions: ["CREATE", "READ", "UPDATE"] },
      { resource: "REVIEW", actions: ["READ", "UPDATE", "DELETE"] },
      { resource: "CART", actions: ["READ"] },
    ],
  },
  {
    name: "ADMIN",
    rank: 80,
    description: "Administrator — broad access, but cannot manage staff/roles at OWNER level",
    isSystem: true, // seeded default role — cannot be deleted via the API (see roles.service.js)
    permissions: [
      { resource: "USER", actions: ["CREATE", "READ", "UPDATE", "DELETE"] },
      { resource: "STAFF", actions: ["CREATE", "READ", "UPDATE"] },
      { resource: "PRODUCT", actions: ["MANAGE"] },
      { resource: "CATEGORY", actions: ["MANAGE"] },
      { resource: "ORDER", actions: ["MANAGE"] },
      { resource: "PAYMENT", actions: ["READ", "UPDATE"] },
      { resource: "DELIVERY", actions: ["MANAGE"] },
      { resource: "REVIEW", actions: ["MANAGE"] },
      { resource: "CART", actions: ["READ"] },
      { resource: "SETTINGS", actions: ["READ", "UPDATE"] },
      { resource: "ROLE", actions: ["READ"] },
    ],
  },
  {
    name: "OWNER",
    rank: 100,
    description: "Full system access, including staff and role management",
    isSystem: true,
    permissions: [
      { resource: "USER", actions: ["MANAGE"] },
      { resource: "STAFF", actions: ["MANAGE"] },
      { resource: "PRODUCT", actions: ["MANAGE"] },
      { resource: "CATEGORY", actions: ["MANAGE"] },
      { resource: "ORDER", actions: ["MANAGE"] },
      { resource: "PAYMENT", actions: ["MANAGE"] },
      { resource: "DELIVERY", actions: ["MANAGE"] },
      { resource: "REVIEW", actions: ["MANAGE"] },
      { resource: "CART", actions: ["MANAGE"] },
      { resource: "SETTINGS", actions: ["MANAGE"] },
      { resource: "ROLE", actions: ["MANAGE"] },
    ],
  },
];

/** Convenience lookup: role name -> rank, e.g. ROLE_RANKS.OWNER === 100 */
export const ROLE_RANKS = Object.fromEntries(
  ROLE_DEFINITIONS.map((role) => [role.name, role.rank])
);