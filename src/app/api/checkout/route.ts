import { body, route } from "@/lib/api";
import { getCart } from "@/lib/cart";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { cancelOrder, createOrder } from "@/lib/orders";
import { apiUser } from "@/lib/session";
import { stripe } from "@/lib/stripe";
import { checkoutSchema } from "@/lib/validation";

/** Creates the order from the server-side cart (client prices are never used). */
export const POST = route(async (req) => {
  const user = await apiUser();
  const contact = await body(req, checkoutSchema);
  const cart = await getCart(user.id);
  if (cart.hasIssues) throw new AppError("Fix the problems in your cart before checking out", 409);

  const order = await createOrder(
    user.id,
    cart.lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
    contact,
  );
  if (order.paymentProvider === "MOCK") return { url: `/checkout/mock/${order.id}` };

  try {
    const items = await prisma.orderItem.findMany({ where: { orderId: order.id } });
    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        customer_email: user.email,
        client_reference_id: order.id,
        metadata: { orderId: order.id },
        line_items: items.map((item) => ({
          quantity: item.quantity,
          price_data: { currency: order.currency, unit_amount: item.unitPriceMinor, product_data: { name: item.title } },
        })),
        // 30 minutes is Stripe's minimum; the extra minute absorbs clock drift.
        expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
        success_url: `${env.appUrl}/orders/${order.id}?checkout=success`,
        cancel_url: `${env.appUrl}/cart`,
      },
      { idempotencyKey: `checkout-${order.id}` },
    );
    await prisma.order.update({ where: { id: order.id }, data: { stripeSessionId: session.id } });
    return { url: session.url };
  } catch (error) {
    await cancelOrder(order.id, "The payment session could not be created");
    throw error;
  }
});
