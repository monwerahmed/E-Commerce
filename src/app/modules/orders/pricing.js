import { getSetting } from "../../utils/systemSettings.js";
import { generateUniqueCode } from "../../utils/generateCode.js";
import prisma from "../../config/database.js";

export const generateOrderNumber = () =>
  generateUniqueCode("ORD", async (candidate) => {
    const existing = await prisma.order.findUnique({ where: { orderNumber: candidate } });
    return !!existing;
  });

/**
 * Computes tax/shipping/total from a subtotal using the same cached
 * SystemSetting values (tax_rate, shipping_cost, free_shipping_threshold)
 * everywhere an order gets created — orders.service.js's direct
 * "buy now" flow AND cart.service.js's cart checkout both call this, so
 * the pricing rules can't silently drift between the two entry points.
 */
export const computeOrderTotals = async (subtotal) => {
  const [taxRatePercent, flatShippingCost, freeShippingThreshold] = await Promise.all([
    getSetting("tax_rate", 0),
    getSetting("shipping_cost", 0),
    getSetting("free_shipping_threshold", Infinity),
  ]);

  const tax = Math.round(subtotal * (Number(taxRatePercent) / 100));
  const shippingCost = subtotal >= Number(freeShippingThreshold) ? 0 : Number(flatShippingCost);
  const discount = 0; // no coupon/promo system — field exists on the schema for when one does
  const total = subtotal + tax + shippingCost - discount;

  return { subtotal, tax, shippingCost, discount, total };
};

/** Builds the OrderItem[] `create` payload (Prisma nested-write shape) from a Map<variantId, variant+product>. */
export const buildOrderItemsData = (items, variantById) =>
  items.map((item) => {
    const variant = variantById.get(item.variantId);
    return {
      variantId: variant.id,
      quantity: item.quantity,
      unitPrice: variant.price,
      total: variant.price * item.quantity,
      productName: variant.product.name,
      variantName: [variant.size, variant.color].filter(Boolean).join(" / ") || null,
      productImage: variant.product.images?.[0] ?? null,
      sku: variant.sku,
    };
  });