import ApiError from "../utils/ApiError.js";

/**
 * Catches requests to routes that don't exist and forwards a 404
 * ApiError to the central error handler below. Mount after all routes.
 */
export const notFound = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/**
 * Central error handler. Every thrown ApiError (and any unexpected error,
 * normalized into one) is rendered here as a consistent JSON shape.
 * Must be the LAST middleware registered in app.js.
 */
export const errorHandler = (err, _req, res, _next) => {
  let error = err;

  // Normalize Prisma's unique-constraint violation into a friendly 409
  if (error.code === "P2002") {
    const field = error.meta?.target?.join(", ") || "field";
    error = new ApiError(409, `A record with this ${field} already exists`);
  }

  // Normalize Prisma's "record not found" into a 404
  if (error.code === "P2025") {
    error = new ApiError(404, "Record not found");
  }

  if (!(error instanceof ApiError)) {
    error = new ApiError(
      error.statusCode || 500,
      error.message || "Internal Server Error",
      [],
      error.stack
    );
  }

  res.status(error.statusCode).json({
    success: false,
    message: error.message,
    errors: error.errors,
    ...(process.env.NODE_ENV === "development" ? { stack: error.stack } : {}),
  });
};