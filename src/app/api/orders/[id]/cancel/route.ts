import { route, type IdContext } from "@/lib/api";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { cancelOrder } from "@/lib/orders";
import { apiUser } from "@/lib/session";
import { stripe } from "@/lib/stripe";

export const POST = route<IdContext>(async (_req, { params }) => {
  const user = await apiUser();
  const order = await prisma.order.findFirst({ where: { id: (await params).id, buyerId: user.id } });
  if (!order) throw new AppError("Order not found", 404);
  if (!(await cancelOrder(order.id, "Cancelled by buyer"))) {
    throw new AppError("Only pending orders can be cancelled", 409);
  }
  if (order.stripeSessionId) {
    // Best effort: if the buyer pays anyway, the webhook refunds the payment.
    await stripe().checkout.sessions.expire(order.stripeSessionId).catch(console.error);
  }
});
