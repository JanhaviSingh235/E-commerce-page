import { ActionButton } from "@/components/client";
import { Badge, Empty } from "@/components/ui";
import { prisma } from "@/lib/db";
import { date, money } from "@/lib/format";
import { pageVendor } from "@/lib/session";

export default async function VendorOrdersPage() {
  const { shop } = await pageVendor("/vendor/orders");
  const orders = await prisma.vendorOrder.findMany({
    where: { shopId: shop.id },
    include: { items: true, order: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="flex flex-col gap-3">
      {orders.length === 0 && <Empty>No orders yet.</Empty>}
      {orders.map((vo) => (
        <div key={vo.id} className="card flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-semibold">Order {vo.orderId.slice(-8).toUpperCase()}</h2>
            <Badge status={vo.status} />
            <span className="text-sm text-stone-600">{date(vo.createdAt)}</span>
            <span className="ml-auto font-semibold">{money(vo.subtotalMinor, vo.order.currency)}</span>
          </div>
          {vo.items.map((item) => (
            <p key={item.id} className="text-sm">{item.quantity} × {item.title} ({item.sku})</p>
          ))}
          {/* Contact details are shown only for orders this shop actually has to deliver. */}
          {(vo.status === "PAID" || vo.status === "PACKED" || vo.status === "SHIPPED") && (
            <p className="text-sm text-stone-600">
              {vo.order.contactName}, {vo.order.phone} — {vo.order.address}
            </p>
          )}
          <div>
            {vo.status === "PAID" && (
              <ActionButton url={`/api/vendor/orders/${vo.id}`} method="PATCH" payload={{ status: "PACKED" }}>
                Mark packed
              </ActionButton>
            )}
            {vo.status === "PACKED" && (
              <ActionButton url={`/api/vendor/orders/${vo.id}`} method="PATCH" payload={{ status: "SHIPPED" }}>
                Mark shipped
              </ActionButton>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
