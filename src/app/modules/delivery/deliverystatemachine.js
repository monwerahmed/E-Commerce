import ApiError from "../../utils/ApiError.js";

/**
 * `Delivery.status` is a plain `String` in the schema (not a Postgres
 * enum like `Order.status`), so the set of valid values and the legal
 * transitions between them are enforced entirely in application code —
 * same FSM approach as orderStateMachine.js, just without DB-level enum
 * backup. `DELIVERED` and `FAILED`/`RETURNED` are terminal.
 */
const DELIVERY_TRANSITIONS = {
  PENDING: ["PROCESSING", "FAILED"],
  PROCESSING: ["SHIPPED", "FAILED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "FAILED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "FAILED"],
  DELIVERED: ["RETURNED"],
  FAILED: ["PROCESSING"], // allow a retry after a failed attempt
  RETURNED: [],
};

export const DELIVERY_STATUSES = Object.keys(DELIVERY_TRANSITIONS);

export const assertValidDeliveryTransition = (currentStatus, nextStatus) => {
  const allowed = DELIVERY_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new ApiError(
      400,
      `Cannot transition a delivery from "${currentStatus}" to "${nextStatus}". Allowed next states: ${
        allowed.length ? allowed.join(", ") : "none (terminal status)"
      }`
    );
  }
};