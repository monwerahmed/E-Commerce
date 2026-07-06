import ApiError from "../utils/ApiError.js";

/**
 * Validates `req[source]` (default: body) against a zod schema.
 * On success, replaces req[source] with the parsed/coerced data so
 * downstream code can trust types (e.g. query strings coerced to numbers).
 * On failure, forwards a 400 ApiError with a field-level error list.
 *
 * Usage: router.post("/login", validate(loginSchema), controller.login)
 *        router.get("/", validate(listQuerySchema, "query"), controller.list)
 *        router.get("/:id", validate(idParamSchema, "params"), controller.get)
 */
export const validate = (schema, source = "body") => (req, _res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || source,
      message: issue.message,
    }));
    return next(new ApiError(400, "Validation failed", errors));
  }

  // ✅ FIX: Check if we are handling a read-only property like query or params
  if (source === "query" || source === "params") {
    // Clear the existing properties without destroying the object reference
    for (const key in req[source]) {
      delete req[source][key];
    }
    // Safely inject the parsed/sanitized Zod data back into it
    Object.assign(req[source], result.data);
  } else {
    // req.body is a standard mutable property, so assignment works perfectly here
    req[source] = result.data;
  }

  //req[source] = result.data;
  next();
};