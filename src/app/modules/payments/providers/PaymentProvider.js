/**
 * Abstract base for a payment provider. This is the Strategy pattern:
 * `PaymentService` depends only on this interface, never on a concrete
 * provider — so adding a real gateway later (Stripe, PayPal, ...) means
 * writing one new class and registering it in `providers/index.js`,
 * with zero changes to payments.service.js.
 *
 * Any subclass MUST implement both methods with this exact contract.
 */
export class PaymentProvider {
  /**
   * @param {{ amount: number, cardNumber: string }} input - amount in cents
   * @returns {Promise<{ success: boolean, transactionId: string|null, cardLast4: string|null, cardBrand: string|null, failureReason?: string }>}
   */
  async charge(_input) {
    throw new Error("charge() must be implemented by a PaymentProvider subclass");
  }

  /**
   * @param {{ transactionId: string, amount: number }} input
   * @returns {Promise<{ success: boolean, failureReason?: string }>}
   */
  async refund(_input) {
    throw new Error("refund() must be implemented by a PaymentProvider subclass");
  }
}