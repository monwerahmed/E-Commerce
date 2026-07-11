/**
 * Generates a human-readable unique code like "MANAGER-K3F9Q1" or
 * "ORD-M2K9X4Q1", retrying on the rare collision.
 *
 * Extracted from staff.service.js's original inline `_generateStaffId` so
 * order numbers, staff codes, and mock transaction ids all share one
 * implementation instead of three copies of the same timestamp+random
 * suffix logic.
 *
 * @param {string} prefix - e.g. "ORD", "MANAGER", "TXN"
 * @param {(candidate: string) => Promise<boolean>} existsCheck - resolves true if the code is taken
 */
export const generateUniqueCode = async (prefix, existsCheck) => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const suffix =
      Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
    const candidate = `${prefix}-${suffix}`;
    if (!(await existsCheck(candidate))) return candidate;
  }
  throw new Error(`Failed to generate a unique code for prefix "${prefix}" after 5 attempts`);
};