/**
 * Cached accessor for `SystemSetting` rows. These are read on essentially
 * every order creation (tax rate, shipping cost, free-shipping threshold)
 * but change on the order of once in a long while — a textbook case for
 * caching: high read frequency, low write frequency, small dataset.
 *
 * Built on the same shared TTL cache factory as permissions/categories/
 * products (utils/cache.js) rather than a bespoke implementation.
 */
import prisma from "../config/database.js";
import { createTTLCache } from "./cache.js";

const SETTINGS_CACHE_TTL_MS = Number(process.env.SETTINGS_CACHE_TTL_MS) || 5 * 60_000; // 5 min
const cache = createTTLCache("SETTING", SETTINGS_CACHE_TTL_MS);

/** Returns the raw `value` (Json column) for a setting key, or `fallback` if not configured. */
export const getSetting = async (key, fallback = null) => {
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  const setting = await prisma.systemSetting.findUnique({ where: { key } });
  const value = setting ? setting.value : fallback;
  cache.set(key, value);
  return value;
};

/** Call after any write to SystemSetting so the next read isn't stale for up to SETTINGS_CACHE_TTL_MS. */
export const invalidateSettingsCache = (key = null) => cache.invalidate(key ?? undefined);