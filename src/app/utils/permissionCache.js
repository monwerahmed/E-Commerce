/**
 * Permission lookup cache — thin wrapper around the shared TTL cache
 * factory (utils/cache.js), keyed by ROLE id + resource.
 *
 * Keying by role (not by individual user/staff) means the cache stays
 * small and stable: a handful of roles vs. potentially thousands of
 * users, and role grants change far less often than users churn.
 */
import { createTTLCache } from "./cache.js";

const DEFAULT_TTL_MS = Number(process.env.PERMISSION_CACHE_TTL_MS) || 60_000;
const ALL_RESOURCES = [
  "USER", "STAFF", "PRODUCT", "CATEGORY", "ORDER",
  "PAYMENT", "DELIVERY", "REVIEW", "CART", "SETTINGS", "ROLE",
];

const cache = createTTLCache("PERMISSION", DEFAULT_TTL_MS);

const buildKey = (roleId, resource) => `${roleId}:${resource}`;

/** Returns cached actions for a role+resource, or `undefined` on a miss/expiry. */
export const getCachedPermission = (roleId, resource) => cache.get(buildKey(roleId, resource));

/** `actions` may be `null` — a valid cached value meaning "no grant exists." */
export const setCachedPermission = (roleId, resource, actions, ttlMs) =>
  cache.set(buildKey(roleId, resource), actions, ttlMs);

/**
 * Call whenever a role's permissions change (e.g. a future "update role"
 * endpoint) so the next request re-reads from the DB instead of serving a
 * stale grant for up to DEFAULT_TTL_MS. If `resource` is omitted, every
 * resource grant cached for that role is cleared.
 */
export const invalidatePermissionCache = (roleId, resource = null) => {
  if (resource) {
    cache.invalidate(buildKey(roleId, resource));
    return;
  }
  for (const resourceName of ALL_RESOURCES) {
    cache.invalidate(buildKey(roleId, resourceName));
  }
};