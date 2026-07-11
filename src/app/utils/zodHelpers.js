import { z } from "zod";

/**
 * `z.coerce.boolean()` is a footgun: it calls `Boolean(value)` under the
 * hood, and `Boolean("false")` is `true` — any non-empty string coerces
 * to `true`, silently. That's wrong for query params (`?isFeatured=false`)
 * and for any multipart/form field, since those always arrive as strings.
 *
 * This preprocesses "true"/"false" strings explicitly (case-insensitive)
 * before handing off to a real z.boolean(), and passes actual booleans
 * through unchanged (so it still works for plain JSON request bodies too).
 */
export const zStringBoolean = z.preprocess((value) => {
  if (typeof value === "string") {
    if (value.toLowerCase() === "true") return true;
    if (value.toLowerCase() === "false") return false;
  }
  return value;
}, z.boolean());