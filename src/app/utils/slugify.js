/**
 * Converts a display name into a URL-safe slug.
 * "Home & Living" -> "home-living", "  Nike Air Max 90!" -> "nike-air-max-90"
 */
export const slugify = (text) =>
  text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-") // any run of non-alphanumeric chars -> single hyphen
    .replace(/^-+|-+$/g, ""); // trim leading/trailing hyphens

/**
 * Generates a slug guaranteed unique against the DB, by appending a short
 * random suffix on collision. Bounded to a handful of attempts — if it's
 * still colliding after that, something is wrong upstream (e.g. a bad
 * uniqueness check function) rather than genuinely exhausted slug space.
 *
 * @param {string} baseText - the text to slugify (e.g. product/category name)
 * @param {(slug: string) => Promise<boolean>} existsCheck - resolves true if the slug is taken
 */
export const generateUniqueSlug = async (baseText, existsCheck) => {
  const base = slugify(baseText);
  let candidate = base;
  let attempt = 0;

  while (await existsCheck(candidate)) {
    attempt += 1;
    if (attempt > 5) {
      throw new Error(`Unable to generate a unique slug for "${baseText}" after 5 attempts`);
    }
    const suffix = Math.random().toString(36).slice(2, 6); // 4-char random suffix
    candidate = `${base}-${suffix}`;
  }

  return candidate;
};