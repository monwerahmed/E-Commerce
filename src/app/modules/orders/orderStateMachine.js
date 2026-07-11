import ApiError from "../../utils/ApiError.js";

/**
 * Finite state machine for `Order.status`. Every legal transition is
 * listed explicitly; anything not listed is rejected. This exists so
 * "can an order go from SHIPPED back to PENDING" isn't a question
 * answered ad hoc in three different places (create, staff status
 * update, payment refund) — it's answered once, here, and every caller
 * goes through `assertValidTransition`.
 *
 * CANCELLED / REFUNDED / FAILED are terminal — no transitions out.
 */
const ORDER_TRANSITIONS = {
  PENDING: ["CONFIRMED", "CANCELLED", "FAILED"],
  CONFIRMED: ["PROCESSING", "CANCELLED", "REFUNDED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "REFUNDED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
  FAILED: [],
};

/** Statuses from which stock was already decremented and should be restored on exit. */
export const STOCK_HOLDING_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

export const assertValidTransition = (currentStatus, nextStatus) => {
  const allowed = ORDER_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new ApiError(
      400,
      `Cannot transition an order from "${currentStatus}" to "${nextStatus}". Allowed next states: ${
        allowed.length ? allowed.join(", ") : "none (terminal status)"
      }`
    );
  }
};

export default ORDER_TRANSITIONS;