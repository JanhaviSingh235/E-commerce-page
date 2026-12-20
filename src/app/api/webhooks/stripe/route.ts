import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { cancelOrder, confirmPayment } from "@/lib/orders";
import { prisma } from "@/lib/db";
import { stripe } from "@/lib/stripe";

/** Authenticated by Stripe's signature over the raw body, not by a session. */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Any error thrown below yields a 500, which makes Stripe retry; every step is idempotent.
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      const order = await findOrder(session);
      if (!order || session.payment_status !== "paid") break;
      const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
      if (session.amount_total !== order.totalMinor || session.currency !== order.currency) {
        console.error(`Amount mismatch for order ${order.id}; leaving it pending for manual review`);
        break;
      }
      await confirmPayment(order.id, intent);
      break;
    }
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      const order = await findOrder(event.data.object);
      if (order) await cancelOrder(order.id, "Payment was not completed");
      break;
    }
  }
  return NextResponse.json({ received: true });
}

async function findOrder(session: Stripe.Checkout.Session) {
  const id = session.metadata?.orderId;
  return id ? prisma.order.findFirst({ where: { id, paymentProvider: "STRIPE" } }) : null;
}
