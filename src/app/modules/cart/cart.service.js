import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { BaseService } from "../../utils/BaseService.js";
import orderService from "../orders/orders.service.js";

const CART_EXPIRY_DAYS = Number(process.env.CART_EXPIRY_DAYS) || 30;

const CART_INCLUDE = {
  items: { include: { variant: { include: { product: true } } }, orderBy: { createdAt: "asc" } },
};

/**
 * "Available" stock is `stock - reservedStock`, not `stock` alone — a
 * unit sitting in someone's cart is spoken for even though it hasn't
 * been sold yet. This is the first module to actually use
 * `ProductVariant.reservedStock`, which existed in the schema from the
 * very first pass but had nothing writing to it until now.
 *
 * `stock - reservedStock >= quantity` is a comparison between two
 * columns, which Prisma's query builder can't express in a `where`
 * clause — there's no `{ stock: { gte: someOtherColumn } }` syntax. Raw
 * SQL is used for exactly these three operations, and nowhere else in
 * the app, specifically because this is the one place the query builder
 * genuinely can't do what's needed; every other atomic update in the app
 * (orders.service.js's stock decrement) uses Prisma's normal
 * `updateMany` since it only compares a column against a plain number.
 */
class CartService extends BaseService {
  constructor() {
    super(prisma.cart, "Cart not found");
  }

  async _getOrCreateCart(customerId) {
    const existing = await prisma.cart.findUnique({ where: { customerId } });
    if (existing) return existing;

    return prisma.cart.create({
      data: { customerId, expiresAt: new Date(Date.now() + CART_EXPIRY_DAYS * 24 * 60 * 60 * 1000) },
    });
  }

  /** Atomically reserves `quantity` units, or throws 409 if fewer than `quantity` are available. */
  async _reserveStock(client, variantId, quantity) {
    const affected = await client.$executeRaw`
      UPDATE "product_variants"
      SET "reservedStock" = "reservedStock" + ${quantity}
      WHERE "id" = ${variantId} AND "stock" - "reservedStock" >= ${quantity}
    `;
    if (affected === 0) {
      throw new ApiError(409, `Insufficient stock available for variant ${variantId}`);
    }
  }

  /** Best-effort release — floors at 0 defensively; never throws (removing/reducing a cart item shouldn't fail the request). */
  async _releaseStock(client, variantId, quantity) {
    await client.$executeRaw`
      UPDATE "product_variants"
      SET "reservedStock" = GREATEST("reservedStock" - ${quantity}, 0)
      WHERE "id" = ${variantId}
    `;
  }

  /** Checkout step: converts an existing reservation directly into a hard stock deduction, atomically. */
  async _convertReservationToStock(tx, variantId, quantity) {
    const affected = await tx.$executeRaw`
      UPDATE "product_variants"
      SET "stock" = "stock" - ${quantity}, "reservedStock" = GREATEST("reservedStock" - ${quantity}, 0)
      WHERE "id" = ${variantId} AND "reservedStock" >= ${quantity}
    `;
    if (affected === 0) {
      throw new ApiError(409, `Reservation for variant ${variantId} is no longer valid — please refresh your cart`);
    }
  }

  async _recomputeAndSaveTotal(cartId) {
    const items = await prisma.cartItem.findMany({ where: { cartId } });
    const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    await prisma.cart.update({ where: { id: cartId }, data: { total } });
    return total;
  }

  /**
   * Returns the cart with each item flagged `priceChanged` if the
   * product's current price has moved since it was added — `unitPrice`
   * on CartItem is a snapshot from add-time, not live, so this surfaces
   * that discrepancy to the client rather than silently charging a
   * different amount than what was shown in the cart.
   */
  async getCart(customerId) {
    const cart = await this._getOrCreateCart(customerId);
    const full = await prisma.cart.findUnique({ where: { id: cart.id }, include: CART_INCLUDE });

    return {
      ...full,
      items: full.items.map((item) => ({
        ...item,
        priceChanged: item.unitPrice !== item.variant.price,
      })),
    };
  }

  async addItem(customerId, { variantId, quantity }) {
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant || !variant.isActive) throw new ApiError(404, "Product variant not found or inactive");

    const cart = await this._getOrCreateCart(customerId);

    const existing = await prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });

    await this._reserveStock(prisma, variantId, quantity); // reserves only the NEW quantity being added

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + quantity, unitPrice: variant.price },
      });
    } else {
      await prisma.cartItem.create({
        data: { cartId: cart.id, variantId, quantity, unitPrice: variant.price },
      });
    }

    await this._recomputeAndSaveTotal(cart.id);
    return this.getCart(customerId);
  }

  async _getOwnedItemOrThrow(customerId, itemId) {
    const item = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true, variant: true },
    });
    if (!item || item.cart.customerId !== customerId) {
      throw new ApiError(404, "Cart item not found");
    }
    return item;
  }

  async updateItemQuantity(customerId, itemId, quantity) {
    const item = await this._getOwnedItemOrThrow(customerId, itemId);

    if (quantity === 0) return this.removeItem(customerId, itemId);

    const delta = quantity - item.quantity;
    if (delta > 0) {
      await this._reserveStock(prisma, item.variantId, delta);
    } else if (delta < 0) {
      await this._releaseStock(prisma, item.variantId, -delta);
    }

    await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity, unitPrice: item.variant.price }, // refresh price snapshot to current
    });

    await this._recomputeAndSaveTotal(item.cartId);
    return this.getCart(customerId);
  }

  async removeItem(customerId, itemId) {
    const item = await this._getOwnedItemOrThrow(customerId, itemId);

    await this._releaseStock(prisma, item.variantId, item.quantity);
    await prisma.cartItem.delete({ where: { id: itemId } });

    await this._recomputeAndSaveTotal(item.cartId);
    return this.getCart(customerId);
  }

  async clearCart(customerId) {
    const cart = await this._getOrCreateCart(customerId);
    const items = await prisma.cartItem.findMany({ where: { cartId: cart.id } });

    for (const item of items) {
      await this._releaseStock(prisma, item.variantId, item.quantity);
    }

    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await prisma.cart.update({ where: { id: cart.id }, data: { total: 0 } });

    return this.getCart(customerId);
  }

  /**
   * Converts the cart into an Order inside one transaction: every item's
   * reservation is atomically converted into a real stock deduction, the
   * order record is created via orders.service.js's shared
   * `_createOrderRecord` (so pricing/order-number/history logic stays
   * identical to direct "buy now" checkout), then the cart is emptied.
   * Any failure — one item's reservation no longer valid, etc. — rolls
   * back everything, leaving the cart untouched.
   */
  async checkout(customerId, { shippingAddress, notes }) {
    const cart = await prisma.cart.findUnique({ where: { customerId }, include: CART_INCLUDE });

    if (!cart || cart.items.length === 0) {
      throw new ApiError(400, "Cart is empty");
    }

    const items = cart.items.map((ci) => ({ variantId: ci.variantId, quantity: ci.quantity }));
    const variantById = new Map(cart.items.map((ci) => [ci.variantId, ci.variant]));

    return prisma.$transaction(async (tx) => {
      for (const item of items) {
        await this._convertReservationToStock(tx, item.variantId, item.quantity);
      }

      const order = await orderService._createOrderRecord(
        tx,
        customerId,
        items,
        variantById,
        shippingAddress,
        notes,
        "CUSTOMER"
      );

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({ where: { id: cart.id }, data: { total: 0 } });

      return order;
    });
  }
  /**
   * Releases stock reservations for carts past their `expiresAt` and
   * clears their items — otherwise an abandoned cart holds its
   * reservation forever, silently shrinking "available" stock
   * (stock - reservedStock) for everyone else. Called on an interval
   * from server.js; see CART_SWEEP_INTERVAL_MS in .env.example.
   */
  async sweepExpiredCarts() {
    const expiredCarts = await prisma.cart.findMany({
      where: { expiresAt: { lt: new Date() }, items: { some: {} } }, // only carts that still have items to release
      include: { items: true },
    });

    for (const cart of expiredCarts) {
      for (const item of cart.items) {
        await this._releaseStock(prisma, item.variantId, item.quantity);
      }
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
      await prisma.cart.update({ where: { id: cart.id }, data: { total: 0 } });
    }

    return expiredCarts.length;
  }
}

export default new CartService();