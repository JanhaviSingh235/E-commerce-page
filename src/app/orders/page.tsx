import Link from "next/link";
import { Badge, Empty } from "@/components/ui";
import { prisma } from "@/lib/db";
import { date, money } from "@/lib/format";
import { pageUser } from "@/lib/session";

export default async function OrdersPage() {
  const user = await pageUser("/orders");
  const orders = await prisma.order.findMany({
    where: { buyerId: user.id },
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">My orders</h1>
      {orders.length === 0 && <Empty>You have not placed any orders yet.</Empty>}
      {orders.map((order) => (
        <Link key={order.id} href={`/orders/${order.id}`} className="card flex flex-wrap items-center gap-3 hover:border-emerald-600">
          <div className="mr-auto">
            <p className="font-semibold">{order.items.map((i) => `${i.title} × ${i.quantity}`).join(", ")}</p>
            <p className="text-sm text-stone-600">{date(order.createdAt)}</p>
          </div>
          <Badge status={order.status} />
          <p className="font-semibold">{money(order.totalMinor, order.currency)}</p>
        </Link>
      ))}
    </div>
  );
}
