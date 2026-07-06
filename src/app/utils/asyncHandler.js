/**
 * Wraps an async Express handler so any rejected promise / thrown error
 * is forwarded to `next(err)` instead of crashing the process or requiring
 * a try/catch in every controller.
 */
const asyncHandler = (requestHandler) => (req, res, next) => {
  Promise.resolve(requestHandler(req, res, next)).catch(next);
};

export default asyncHandler;