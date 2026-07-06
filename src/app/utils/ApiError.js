/**
 * Standardized application error. Thrown anywhere in the request lifecycle
 * (services, controllers, middlewares) and caught by the central
 * error-handling middleware in `middlewares/error.middleware.js`.
 */
class ApiError extends Error {
  constructor(statusCode, message = "Something went wrong", errors = [], stack = "") {
    super(message);

    this.statusCode = statusCode;
    this.success = false;
    this.data = null;
    this.errors = errors; // array of { field, message } for validation errors

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

export default ApiError;