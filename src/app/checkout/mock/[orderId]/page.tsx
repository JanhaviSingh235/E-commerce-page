import { notFound, redirect } from "next/navigation";
import { ActionButton } from "@/components/client";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { money } from "@/lib/format";
import { pageUser } from "@/lib/session";

export default async function MockPaymentPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const user = await pageUser(`/checkout/mock/${orderId}`);
  if (env.paymentMode !== "mock") notFound();
  const order = await prisma.order.findFirst({ where: { id: orderId, buyerId: user.id, paymentProvider: "MOCK" } });
  if (!order) notFound();
  if (order.status !== "PENDING") redirect(`/orders/${order.id}`);

  return (
    <div className="card mx-auto flex max-w-md flex-col items-start gap-3">
      <h1 className="text-xl font-bold">Sandbox payment</h1>
      <p className="text-stone-600">
        This replaces Stripe in local demos. Amount due: <strong>{money(order.totalMinor, order.currency)}</strong>
      </p>
      <ActionButton url="/api/payments/mock" payload={{ orderId: order.id }} redirectTo={`/orders/${order.id}`} className="btn">
        Simulate successful payment
      </ActionButton>
      <ActionButton url={`/api/orders/${order.id}/cancel`} redirectTo={`/orders/${order.id}`}>
        Cancel order
      </ActionButton>
    </div>
  );
}
