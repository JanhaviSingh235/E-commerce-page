import { prisma } from "./db";
import { AppError } from "./errors";
import { env } from "./env";
import { stripe } from "./stripe";

export type CheckoutLine = { productId: string; quantity: number };
export type Contact = { contactName: string; phone: string; address: string };

/**
 * Creates a PENDING order with one VendorOrder per shop. Stock is checked here but
 * only taken when payment is confirmed (see confirmPayment).
 */
export async function createOrder(buyerId: string, lines: CheckoutLine[], contact: Contact) {
  if (lines.length === 0) throw new AppError("Your cart is empty");
  const mode = env.paymentMode;
  if (mode === "disabled") throw new AppError("Checkout is not available right now", 503);

  return prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({
      where: { id: { in: lines.map((l) => l.productId) } },
      include: { shop: true },
    });
    const resolved = lines.map(({ productId, quantity }) => {
      const product = products.find((p) => p.id === productId);
      if (!product || !product.isActive || product.archivedAt || product.shop.status !== "ACTIVE") {
        throw new AppError("An item in your cart is no longer available", 409);
      }
      if (quantity < 1 || quantity > product.stock) {
        throw new AppError(`Not enough stock for ${product.title} (${product.stock} left)`, 409);
      }
      return { product, quantity };
    });

    const order = await tx.order.create({
      data: {
        ...contact,
        buyerId,
        currency: env.currency,
        paymentProvider: mode === "stripe" ? "STRIPE" : "MOCK",
        totalMinor: resolved.reduce((sum, l) => sum + l.quantity * l.product.priceMinor, 0),
      },
    });

    for (const shopId of new Set(resolved.map((l) => l.product.shopId))) {
      const own = resolved.filter((l) => l.product.shopId === shopId);
      const vendorOrder = await tx.vendorOrder.create({
        data: {
          orderId: order.id,
          shopId,
          subtotalMinor: own.reduce((sum, l) => sum + l.quantity * l.product.priceMinor, 0),
        },
      });
      await tx.orderItem.createMany({
        data: own.map(({ product, quantity }) => ({
          orderId: order.id,
          vendorOrderId: vendorOrder.id,
          productId: product.id,
          title: product.title,
          sku: product.sku,
          unitPriceMinor: product.priceMinor,
          quantity,
        })),
      });
    }
    return order;
  });
}

class OutOfStock extends Error {
  constructor(public title: string) {
    super(`Out of stock: ${title}`);
  }
}

export type PaymentResult = "paid" | "already-processed" | "out-of-stock" | "cancelled";

/**
 * Marks an order paid and takes its stock, all or nothing. Safe to call repeatedly
 * and concurrently (webhook retries).
 */
export async function confirmPayment(orderId: string, paymentIntentId?: string): Promise<PaymentResult> {
  let result: PaymentResult;
  try {
    result = await prisma.$transaction(async (tx) => {
      // Claiming the order first makes a concurrent duplicate wait here, then match 0 rows.
      const claimed = await tx.order.updateMany({
        where: { id: orderId, status: "PENDING" },
        data: { status: "PAID", paidAt: new Date(), stripePaymentIntentId: paymentIntentId },
      });
      if (claimed.count === 0) return "already-processed" as const;

      // A fixed lock order prevents deadlocks between orders sharing products.
      const items = await tx.orderItem.findMany({ where: { orderId }, orderBy: { productId: "asc" } });
      for (const item of items) {
        // Check and decrement in one statement: under READ COMMITTED, Postgres locks the
        // row and re-evaluates WHERE after a competing transaction commits.
        const updated = await tx.$executeRaw`
          UPDATE "Product" p SET stock = p.stock - ${item.quantity}, "updatedAt" = NOW()
          FROM "Shop" s
          WHERE p.id = ${item.productId} AND s.id = p."shopId" AND s.status = 'ACTIVE'
            AND p."isActive" AND p."archivedAt" IS NULL AND p.stock >= ${item.quantity}`;
        if (updated !== 1) throw new OutOfStock(item.title);
      }

      await tx.vendorOrder.updateMany({ where: { orderId }, data: { status: "PAID" } });
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      for (const item of items) {
        await tx.cartItem.deleteMany({ where: { userId: order.buyerId, productId: item.productId } });
      }
      return "paid" as const;
    });
  } catch (error) {
    if (!(error instanceof OutOfStock)) throw error;
    await cancelOrder(orderId, `${error.message}. You have not been charged, or will be refunded.`, paymentIntentId);
    result = "out-of-stock";
  }

  if (result !== "paid") {
    // Money arrived for an order that cannot be filled: give it back.
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (order?.status === "CANCELLED") {
      await refundIfCharged(orderId, paymentIntentId);
      if (result === "already-processed") result = "cancelled";
    }
  }
  return result;
}

/** Throws on failure so that Stripe retries the webhook. */
async function refundIfCharged(orderId: string, paymentIntentId?: string) {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  const intent = paymentIntentId ?? order.stripePaymentIntentId;
  if (order.paymentProvider !== "STRIPE" || !intent || order.refundedAt) return;
  await stripe().refunds.create({ payment_intent: intent }, { idempotencyKey: `refund-${orderId}` });
  await prisma.order.update({ where: { id: orderId }, data: { refundedAt: new Date() } });
}

/** Only PENDING orders can be cancelled; they hold no stock, so none is returned. */
export async function cancelOrder(orderId: string, reason: string, paymentIntentId?: string) {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING" },
      data: { status: "CANCELLED", cancelReason: reason, stripePaymentIntentId: paymentIntentId },
    });
    if (claimed.count === 0) return false;
    await tx.vendorOrder.updateMany({ where: { orderId }, data: { status: "CANCELLED" } });
    return true;
  });
}

/** PAID -> PACKED -> SHIPPED. The parent order is FULFILLED once every shop has shipped. */
export async function advanceVendorOrder(shopId: string, vendorOrderId: string, to: "PACKED" | "SHIPPED") {
  return prisma.$transaction(async (tx) => {
    const vendorOrder = await tx.vendorOrder.findFirst({ where: { id: vendorOrderId, shopId } });
    if (!vendorOrder) throw new AppError("Order not found", 404);

    // Without this lock, two shops shipping at once could each miss the other's update.
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${vendorOrder.orderId} FOR UPDATE`;

    const from = to === "PACKED" ? "PAID" : "PACKED";
    const moved = await tx.vendorOrder.updateMany({
      where: { id: vendorOrderId, shopId, status: from },
      data: { status: to },
    });
    if (moved.count === 0) throw new AppError(`Only ${from.toLowerCase()} orders can be marked ${to.toLowerCase()}`, 409);

    const remaining = await tx.vendorOrder.count({
      where: { orderId: vendorOrder.orderId, status: { not: "SHIPPED" } },
    });
    if (remaining === 0) {
      await tx.order.update({ where: { id: vendorOrder.orderId }, data: { status: "FULFILLED" } });
    }
  });
}
