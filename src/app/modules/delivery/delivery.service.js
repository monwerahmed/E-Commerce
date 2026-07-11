import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { BaseService } from "../../utils/BaseService.js";
import { assertValidDeliveryTransition } from "./deliveryStateMachine.js";
import orderService from "../orders/orders.service.js";

const DELIVERY_INCLUDE = { order: true };

/**
 * All routes here are staff-only (see delivery.routes.js) — customers
 * view delivery status through `GET /orders/:id`, which already includes
 * the linked `delivery` record (orders.service.js's ORDER_INCLUDE). A
 * separate customer-facing delivery endpoint would need the exact same
 * ownership-vs-permission handling that orders.service.js's
 * assertOrderAccess already solves, for data customers can already see —
 * duplicating that risk for no new capability wasn't worth it.
 */
class DeliveryService extends BaseService {
  constructor() {
    super(prisma.delivery, "Delivery not found");
  }

  async create({ orderId, address, carrier, trackingNumber, estimatedDelivery, notes }, staffId) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new ApiError(404, "Order not found");

    if (order.status === "PENDING") {
      throw new ApiError(400, "Cannot create a delivery for an order that hasn't been confirmed yet");
    }

    const existing = await prisma.delivery.findUnique({ where: { orderId } });
    if (existing) throw new ApiError(409, "A delivery record already exists for this order");

    return prisma.delivery.create({
      data: {
        orderId,
        address,
        carrier,
        trackingNumber,
        estimatedDelivery,
        notes,
        status: "PENDING",
        managedBy: staffId,
      },
      include: DELIVERY_INCLUDE,
    });
  }

  async list({ page, limit, status }) {
    const { records, pagination } = await this.findMany({
      where: { ...(status ? { status } : {}) },
      page,
      limit,
      include: DELIVERY_INCLUDE,
    });
    return { deliveries: records, pagination };
  }

  async getById(id) {
    const delivery = await prisma.delivery.findUnique({ where: { id }, include: DELIVERY_INCLUDE });
    if (!delivery) throw new ApiError(404, "Delivery not found");
    return delivery;
  }

  /**
   * On transition to DELIVERED, also transitions the parent Order to
   * DELIVERED via orders.service.js's central `transitionStatus` — the
   * two state machines are separate (a delivery can fail/retry without
   * the order itself changing status), but a genuinely completed
   * delivery should be reflected on the order too, not just here.
   */
  async update(id, { status, ...fields }, staffId) {
    const delivery = await this.findById(id);

    if (status) assertValidDeliveryTransition(delivery.status, status);

    const updated = await prisma.delivery.update({
      where: { id },
      data: {
        ...fields,
        ...(status ? { status } : {}),
        ...(status === "DELIVERED" ? { deliveredAt: new Date() } : {}),
        managedBy: staffId,
      },
      include: DELIVERY_INCLUDE,
    });

    if (status === "DELIVERED") {
      await orderService.transitionStatus(delivery.orderId, "DELIVERED", {
        actorType: "STAFF",
        staffId,
        note: "Delivery completed",
      });
    }

    return updated;
  }
}

export default new DeliveryService();