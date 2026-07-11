import ApiError from "../../../utils/ApiError.js";
import { MockPaymentProvider } from "./MockPaymentProvider.js";

/**
 * Registry mapping a provider name to a PaymentProvider instance. This is
 * the piece that makes the Strategy pattern useful in practice: adding a
 * real gateway later is
 *
 *   import { StripePaymentProvider } from "./StripePaymentProvider.js";
 *   const providers = { MOCK: new MockPaymentProvider(), STRIPE: new StripePaymentProvider() };
 *
 * — one line here, one new file, nothing in payments.service.js changes
 * because it only ever calls `.charge()`/`.refund()` on whatever
 * `getProvider()` returns.
 */
const providers = {
  MOCK: new MockPaymentProvider(),
};

export const getProvider = (name) => {
  const provider = providers[name];
  if (!provider) {
    throw new ApiError(400, `Unsupported payment provider "${name}". Supported: ${Object.keys(providers).join(", ")}`);
  }
  return provider;
};