import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { invalidateSettingsCache } from "../../utils/systemSettings.js";

/**
 * Closes the other gap flagged in the previous pass: SystemSetting rows
 * (tax_rate, shipping_cost, free_shipping_threshold, ...) could only be
 * changed via direct DB access. `upsert`/`delete` here call
 * `invalidateSettingsCache(key)` afterward — the cache built in
 * utils/systemSettings.js already supported this, it just had no caller.
 */
class SettingsService {
  async list() {
    return prisma.systemSetting.findMany({ orderBy: { category: "asc" } });
  }

  async getByKey(key) {
    const setting = await prisma.systemSetting.findUnique({ where: { key } });
    if (!setting) throw new ApiError(404, `Setting "${key}" not found`);
    return setting;
  }

  async upsert(key, { value, category, description }, updatedBy) {
    const setting = await prisma.systemSetting.upsert({
      where: { key },
      update: { value, category, description, updatedBy },
      create: { key, value, category, description, updatedBy },
    });

    invalidateSettingsCache(key);
    return setting;
  }

  async delete(key) {
    await this.getByKey(key); // 404s if missing
    await prisma.systemSetting.delete({ where: { key } });
    invalidateSettingsCache(key);
  }
}

export default new SettingsService();