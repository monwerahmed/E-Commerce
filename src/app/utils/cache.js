/**
 * Generic in-memory TTL cache factory.
 *
 * Originally each feature that needed caching (permissions, category
 * tree, product lookups) wrote its own copy of "Map + expiresAt" logic.
 * That's the same 15 lines duplicated three times — this factory is the
 * single implementation; every cache in the app is just a differently
 * namespaced instance of it (see permissionCache.js, categories.service.js,
 * products.service.js).
 *
 * Swap-out note: single-process Map — fine for one server instance, but
 * won't stay in sync across multiple instances/pods. If you scale
 * horizontally, this is the one file to swap for a Redis-backed
 * implementation; every caller uses the same get/set/invalidate shape
 * regardless of backing store.
 */
export const createTTLCache = (namespace, defaultTtlMs = 60_000) => {
  const store = new Map(); // key -> { value, expiresAt }

  const buildKey = (key) => `${namespace}:${key}`;

  const get = (key) => {
    const entry = store.get(buildKey(key));
    if (!entry) return undefined;

    if (Date.now() > entry.expiresAt) {
      store.delete(buildKey(key));
      return undefined;
    }

    return entry.value;
  };

  const set = (key, value, ttlMs = defaultTtlMs) => {
    store.set(buildKey(key), { value, expiresAt: Date.now() + ttlMs });
  };

  /** Deletes one key, or every key in this namespace if `key` is omitted. */
  const invalidate = (key) => {
    if (key !== undefined) {
      store.delete(buildKey(key));
      return;
    }
    const prefix = `${namespace}:`;
    for (const storedKey of store.keys()) {
      if (storedKey.startsWith(prefix)) store.delete(storedKey);
    }
  };

  return { get, set, invalidate };
};