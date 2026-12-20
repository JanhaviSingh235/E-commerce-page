import { z } from "zod";
import { body, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { confirmPayment } from "@/lib/orders";
import { apiUser } from "@/lib/session";

/** Stands in for the Stripe webhook in local demos. Disabled unless PAYMENT_MODE=mock. */
export const POST = route(async (req) => {
  if (env.paymentMode !== "mock") throw new AppError("Not found", 404);
  const user = await apiUser();
  const { orderId } = await body(req, z.object({ orderId: z.string() }));
  const order = await prisma.order.findFirst({ where: { id: orderId, buyerId: user.id, paymentProvider: "MOCK" } });
  if (!order) throw new AppError("Order not found", 404);
  return { result: await confirmPayment(order.id) };
});
