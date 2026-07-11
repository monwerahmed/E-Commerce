import { PaymentProvider } from "./PaymentProvider.js";
import { generateUniqueCode } from "../../../utils/generateCode.js";

/**
 * Simulates a payment gateway with no real network calls or external
 * dependency — lets the whole order → payment → refund flow be built and
 * tested end-to-end before a real provider (Stripe, etc.) is wired in.
 *
 * Follows the common test-card convention (cards ending in "0002"
 * simulate a decline) so failure paths are exercisable deterministically
 * rather than only the happy path.
 */
export class MockPaymentProvider extends PaymentProvider {
  async charge({ amount, cardNumber }) {
    const last4 = cardNumber.slice(-4);

    if (last4 === "0002") {
      return {
        success: false,
        transactionId: null,
        cardLast4: last4,
        cardBrand: "MOCK",
        failureReason: "Card declined (simulated)",
      };
    }

    const transactionId = await generateUniqueCode("TXN", async () => false); // no DB uniqueness constraint on this field, collisions astronomically unlikely

    return {
      success: true,
      transactionId,
      cardLast4: last4,
      cardBrand: "MOCK",
    };
  }

  async refund({ transactionId }) {
    // Always succeeds in the mock — a real provider integration would
    // call out here and could legitimately fail (network error, refund
    // window expired, etc.), which is why refund() returns a result
    // object rather than throwing, same as charge().
    return { success: true, transactionId };
  }
}