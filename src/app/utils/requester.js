/**
 * Builds the minimal shape orders.service.js / payments.service.js need
 * for ownership checks, from the JWT payload attached by auth.middleware.js.
 * Kept in one place so both controllers build it identically.
 */
export const toRequester = (user) => ({
  userType: user.userType,
  sub: user.sub,
  customerId: user.customerId,
});