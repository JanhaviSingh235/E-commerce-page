import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/client";
import { Badge } from "@/components/ui";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { date, money } from "@/lib/format";
import { pageUser } from "@/lib/session";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { id } = await params;
  const user = await pageUser(`/orders/${id}`);
  const order = await prisma.order.findFirst({
    where: { id, buyerId: user.id },
    include: { vendorOrders: { include: { shop: true, items: true } } },
  });
  if (!order) notFound();
  const { checkout } = await searchParams;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Order {order.id.slice(-8).toUpperCase()}</h1>
        <Badge status={order.status} />
      </div>
      <p className="text-sm text-stone-600">Placed {date(order.createdAt)}</p>

      {checkout === "success" && order.status === "PENDING" && (
        <p className="card border-amber-300">
          Waiting for payment confirmation. <Link href={`/orders/${order.id}?checkout=success`} className="underline">Refresh</Link>
        </p>
      )}
      {order.status === "PAID" && <p className="card border-emerald-300">Payment received. Thank you!</p>}
      {order.cancelReason && <p className="card border-red-300">{order.cancelReason}</p>}

      {order.vendorOrders.map((vendorOrder) => (
        <div key={vendorOrder.id} className="card">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">{vendorOrder.shop.name}</h2>
            <Badge status={vendorOrder.status} />
          </div>
          {vendorOrder.items.map((item) => (
            <p key={item.id} className="flex justify-between text-sm">
              <span>{item.title} × {item.quantity}</span>
              <span>{money(item.unitPriceMinor * item.quantity, order.currency)}</span>
            </p>
          ))}
          <p className="mt-2 text-right text-sm font-semibold">Subtotal {money(vendorOrder.subtotalMinor, order.currency)}</p>
        </div>
      ))}

      <p className="text-right text-lg font-bold">Total: {money(order.totalMinor, order.currency)}</p>
      <p className="text-sm text-stone-600">
        Deliver to {order.contactName}, {order.phone} — {order.address}
      </p>

      {order.status === "PENDING" && (
        <div className="flex gap-2">
          {order.paymentProvider === "MOCK" && env.paymentMode === "mock" && (
            <Link href={`/checkout/mock/${order.id}`} className="btn">Pay now</Link>
          )}
          <ActionButton url={`/api/orders/${order.id}/cancel`} confirm="Cancel this order?">
            Cancel order
          </ActionButton>
        </div>
      )}
    </div>
  );
}
