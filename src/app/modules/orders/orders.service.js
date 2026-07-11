import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { BaseService } from "../../utils/BaseService.js";
import { assertValidTransition, STOCK_HOLDING_STATUSES } from "./orderStateMachine.js";
import { computeOrderTotals, buildOrderItemsData, generateOrderNumber } from "./pricing.js";

const ORDER_INCLUDE = {
  items: true,
  payment: true,
  delivery: true,
  history: { orderBy: { createdAt: "desc" } },
};

/**
 * Orders are the one resource in this app where getting concurrency
 * wrong has a direct financial consequence (overselling stock), so the
 * stock deduction on checkout is written as an atomic conditional update
 * rather than the more obvious "read stock, check in JS, then write" —
 * see `_decrementStockOrThrow` below for why that distinction matters.
 */
class OrderService extends BaseService {
  constructor() {
    super(prisma.order, "Order not found");
  }


  async _getCustomerIdForUser(userId) {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new ApiError(403, "Only customer accounts can perform this action");
    return customer.id;
  }

  /**
   * Ownership gate reused by both orders.service.js and payments.service.js:
   * staff already cleared checkPermission("ORDER", "READ"/"UPDATE") at the
   * route level, so they pass through unconditionally. Customers may only
   * ever touch their own orders — returns 404 rather than 403 on mismatch
   * so a customer probing random order ids can't tell "exists but isn't
   * yours" apart from "doesn't exist."
   */
  assertOrderAccess(order, requester) {
    if (requester.userType === "STAFF") return;

    if (order.customerId !== requester.customerId) {
      throw new ApiError(404, "Order not found");
    }
  }

  /**
   * Atomically checks-and-decrements stock in one DB round trip using a
   * conditional `updateMany` (`WHERE id = ? AND stock >= ?`). If two
   * requests raced for the last unit, only one `updateMany` call reports
   * `count: 1` — the other reports `count: 0` and is rejected here. A
   * naive "SELECT stock, check in JS, then UPDATE" has a race window
   * between the read and the write where both requests could pass the
   * check and oversell the item; this collapses check-and-write into a
   * single atomic statement so that window doesn't exist.
   */
  async _decrementStockOrThrow(tx, variantId, quantity) {
    const result = await tx.productVariant.updateMany({
      where: { id: variantId, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });

    if (result.count === 0) {
      throw new ApiError(409, `Insufficient stock for variant ${variantId}`);
    }
  }

  async _restockOrderItems(tx, orderId) {
    const items = await tx.orderItem.findMany({ where: { orderId } });
    for (const item of items) {
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
    }
  }

  /**
   * Checkout. Runs entirely inside one interactive transaction: if stock
   * is insufficient for ANY item, or any other step fails, Prisma rolls
   * back everything already written — there's no partial order with only
   * some items stock-deducted.
   */
//   async createOrder(userId, { items, shippingAddress, notes }) {
//     const customerId = await this._getCustomerIdForUser(userId);

//     const variantIds = items.map((i) => i.variantId);
//     const variants = await prisma.productVariant.findMany({
//       where: { id: { in: variantIds }, isActive: true },
//       include: { product: true },
//     });

//     const variantById = new Map(variants.map((v) => [v.id, v]));
//     for (const item of items) {
//       if (!variantById.has(item.variantId)) {
//         throw new ApiError(404, `Product variant ${item.variantId} not found or inactive`);
//       }
//     }

  /**
   * Creates the Order + OrderItems + initial OrderHistory row. Stock has
   * ALREADY been handled by the caller before this runs — direct "buy
   * now" checkout (createOrder, below) uses a straight atomic decrement;
   * cart checkout (cart.service.js) instead converts an existing
   * reservation into a hard deduction. Those two stock strategies are
   * different enough that forcing them into one shared function would
   * make neither read clearly, so only the identical tail — building the
   * order record itself — is shared here.
   */
  async _createOrderRecord(tx, customerId, items, variantById, shippingAddress, notes, actorType = "CUSTOMER") {
    const subtotal = items.reduce((sum, item) => sum + variantById.get(item.variantId).price * item.quantity, 0);
    const totals = await computeOrderTotals(subtotal);
    const orderNumber = await generateOrderNumber();

    const createdOrder = await tx.order.create({
      data: {
        orderNumber,
        customerId,
        ...totals,
        shippingAddress,
        notes,
        status: "PENDING",
        items: { create: buildOrderItemsData(items, variantById) },
      },
      include: ORDER_INCLUDE,
    });

    await tx.orderHistory.create({
      data: { orderId: createdOrder.id, status: "PENDING", actorType, userId: customerId },
    });

    return createdOrder;
  }

  /**
   * Checkout. Runs entirely inside one interactive transaction: if stock
   * is insufficient for ANY item, or any other step fails, Prisma rolls
   * back everything already written — there's no partial order with only
   * some items stock-deducted.
   */
  async createOrder(userId, { items, shippingAddress, notes }) {
    const customerId = await this._getCustomerIdForUser(userId);

    const variantIds = items.map((i) => i.variantId);
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds }, isActive: true },
      include: { product: true },
    });

    const variantById = new Map(variants.map((v) => [v.id, v]));
    for (const item of items) {
      if (!variantById.has(item.variantId)) {
        throw new ApiError(404, `Product variant ${item.variantId} not found or inactive`);
      }
    }

    return prisma.$transaction(async (tx) => {
      // Deduct stock for every line item first — if any fails, the thrown
      // ApiError aborts the whole transaction and nothing above is committed.
      for (const item of items) {
        await this._decrementStockOrThrow(tx, item.variantId, item.quantity);
      }

      return this._createOrderRecord(tx, customerId, items, variantById, shippingAddress, notes, "CUSTOMER");
    });
  }

  async list({ page, limit, status, customerId }, requester) {
    const where = { ...(status ? { status } : {}) };

    if (requester.userType === "STAFF") {
      // Staff may optionally filter by a specific customer; unfiltered = all customers.
      if (customerId) where.customerId = customerId;
    } else {
      // Customers can NEVER see another customer's orders — the query param
      // above is ignored entirely for them, not merely validated, so there's
      // no way to pass a different id and see someone else's orders.
      where.customerId = requester.customerId;
    }

    const { records, pagination } = await this.findMany({
      where,
      page,
      limit,
      include: ORDER_INCLUDE,
    });

    return { orders: records, pagination };
  }

  async getOrderById(id, requester) {
    const order = await prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) throw new ApiError(404, "Order not found");

    this.assertOrderAccess(order, requester);
    return order;
  }

  /**
   * Central state-transition function — every status change in the app
   * (staff manual update, customer self-cancel, payment success/refund)
   * goes through this one method, so the FSM validation and history
   * logging can't drift between call sites.
   */
  async transitionStatus(orderId, nextStatus, { note, actorType, staffId, userId } = {}) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new ApiError(404, "Order not found");

    assertValidTransition(order.status, nextStatus);

    const isExitingStockHold =
      STOCK_HOLDING_STATUSES.includes(order.status) &&
      ["CANCELLED", "REFUNDED", "FAILED"].includes(nextStatus);

    const updated = await prisma.$transaction(async (tx) => {
      if (isExitingStockHold) {
        await this._restockOrderItems(tx, orderId);
      }

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: nextStatus,
          ...(staffId ? { managedBy: staffId } : {}),
        },
        include: ORDER_INCLUDE,
      });

      await tx.orderHistory.create({
        data: {
          orderId,
          status: nextStatus,
          previousStatus: order.status,
          note,
          actorType: actorType ?? "SYSTEM",
          staffId,
          userId,
        },
      });

      return updatedOrder;
    });

    return updated;
  }

  /** Staff-only general status update — any FSM-legal transition. */
  async updateStatusAsStaff(id, { status, note }, staffId) {
    return this.transitionStatus(id, status, { note, actorType: "STAFF", staffId });
  }

  /** Customer self-service cancellation — narrower than staff updates: ownership + status both enforced. */
  async cancelAsCustomer(id, requester, { note }) {
    if (requester.userType === "STAFF") {
      // This endpoint deliberately has no checkPermission gate (see orders.routes.js) —
      // it relies entirely on "you can only cancel your own order." If staff were
      // allowed through here, that would let ANY authenticated staff member cancel
      // ANY order with no ORDER:UPDATE permission check at all. Staff must use the
      // permission-gated PATCH /orders/:id/status endpoint instead.
      throw new ApiError(403, "Staff must use PATCH /orders/:id/status to change order status");
    }

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) throw new ApiError(404, "Order not found");

    this.assertOrderAccess(order, requester);

    if (!["PENDING", "CONFIRMED"].includes(order.status)) {
      throw new ApiError(
        400,
        `Orders can only be self-cancelled while PENDING or CONFIRMED (current status: ${order.status}). Contact support for later-stage cancellations.`
      );
    }

    return this.transitionStatus(id, "CANCELLED", { note, actorType: "CUSTOMER", userId: requester.customerId });
  }
}

export default new OrderService();