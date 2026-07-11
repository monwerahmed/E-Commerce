import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { BaseService } from "../../utils/BaseService.js";
import { getProvider } from "./providers/index.js";
import orderService from "../orders/orders.service.js";

const PAYMENT_INCLUDE = { order: true };

/**
 * Deliberately does NOT duplicate order ownership logic or status-
 * transition logic — both are imported from orders.service.js
 * (`assertOrderAccess`, `transitionStatus`), which is the single source
 * of truth for "does this order belong to this requester" and "is this
 * status change legal." Payments only adds what's specific to payments:
 * provider selection, charge/refund calls, and the Payment row itself.
 */
class PaymentService extends BaseService {
  constructor() {
    super(prisma.payment, "Payment not found");
  }

  async create({ orderId, provider, cardNumber }, requester) {
    const order = await orderService.getOrderById(orderId, requester); // 404s if not found/not yours

    if (order.payment ) {
      throw new ApiError(409, "A payment already exists for this order");
    }
    if (!["PENDING", "CONFIRMED"].includes(order.status)) {
      throw new ApiError(400, `Order is not payable in its current status (${order.status})`);
    }

    const providerInstance = getProvider(provider);
    const result = await providerInstance.charge({ amount: order.total, cardNumber });

    const payment = await prisma.payment.create({
      data: {
        orderId,
        amount: order.total,
        provider,
        status: result.success ? "COMPLETED" : "FAILED",
        transactionId: result.transactionId,
        cardLast4: result.cardLast4,
        cardBrand: result.cardBrand,
        processedAt: result.success ? new Date() : null,
      },
    });

    if (!result.success) {
      // Recorded above for audit purposes even though it failed, then surfaced as an error.
      throw new ApiError(402, result.failureReason || "Payment was declined");
    }

    if (order.status === "PENDING") {
      await orderService.transitionStatus(orderId, "CONFIRMED", {
        actorType: "SYSTEM",
        note: "Payment received",
      });
    }

    return payment;
  }

  async getById(id, requester) {
    const payment = await prisma.payment.findUnique({ where: { id }, include: PAYMENT_INCLUDE });
    if (!payment) throw new ApiError(404, "Payment not found");

    orderService.assertOrderAccess(payment.order, requester);
    return payment;
  }

  async list({ page, limit, status, orderId }, requester) {
    const where = { ...(status ? { status } : {}), ...(orderId ? { orderId } : {}) };

    if (requester.userType !== "STAFF") {
      // Same IDOR-prevention pattern as orders.service.js: a customer's
      // filter is always forced to their own orders, never trusted from
      // the query string, so they can't list payments belonging to
      // someone else by guessing/incrementing an orderId.
      where.order = { customerId: requester.customerId };
    }

    const { records, pagination } = await this.findMany({
      where,
      page,
      limit,
      include: PAYMENT_INCLUDE,
    });

    return { payments: records, pagination };
  }

  async refund(id, staffId) {
    const payment = await prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new ApiError(404, "Payment not found");

    if (payment.status !== "COMPLETED") {
      throw new ApiError(400, `Only COMPLETED payments can be refunded (current status: ${payment.status})`);
    }

    const providerInstance = getProvider(payment.provider);
    const result = await providerInstance.refund({ transactionId: payment.transactionId, amount: payment.amount });

    if (!result.success) {
      throw new ApiError(502, result.failureReason || "Refund failed at the payment provider");
    }

    const updated = await prisma.payment.update({
      where: { id },
      data: { status: "REFUNDED", processedBy: staffId, processedAt: new Date() },
    });

    // Also restocks the order's items — see STOCK_HOLDING_STATUSES in orderStateMachine.js.
    await orderService.transitionStatus(payment.orderId, "REFUNDED", {
      actorType: "STAFF",
      staffId,
      note: "Payment refunded",
    });

    return updated;
  }
}

export default new PaymentService();