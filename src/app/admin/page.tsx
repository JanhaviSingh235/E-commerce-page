import { ActionButton } from "@/components/client";
import { Badge } from "@/components/ui";
import { prisma } from "@/lib/db";
import { pageUser } from "@/lib/session";

export default async function AdminPage() {
  await pageUser("/admin", "ADMIN");
  const [shops, orderCounts] = await Promise.all([
    prisma.shop.findMany({
      include: { owner: { select: { email: true } }, _count: { select: { products: true, vendorOrders: true } } },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    }),
    prisma.order.groupBy({ by: ["status"], _count: true }),
  ]);
  const countFor = (status: string) => orderCounts.find((c) => c.status === status)?._count ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Admin</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="card">
          <p className="text-sm text-stone-600">All orders</p>
          <p className="text-2xl font-bold">{orderCounts.reduce((sum, c) => sum + c._count, 0)}</p>
        </div>
        {["PENDING", "PAID", "FULFILLED", "CANCELLED"].map((status) => (
          <div key={status} className="card">
            <Badge status={status} />
            <p className="text-2xl font-bold">{countFor(status)}</p>
          </div>
        ))}
      </div>
      <h2 className="text-lg font-semibold">Vendors</h2>
      {shops.map((shop) => (
        <div key={shop.id} className="card flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <p className="font-semibold">{shop.name}</p>
            <p className="text-sm text-stone-600">
              {shop.owner.email} · {shop.area}, {shop.city} · {shop._count.products} products · {shop._count.vendorOrders} orders
              {shop.taxId && ` · GST ${shop.taxId}`}
            </p>
          </div>
          <Badge status={shop.status} />
          {shop.status !== "ACTIVE" && (
            <ActionButton url={`/api/admin/shops/${shop.id}`} method="PATCH" payload={{ status: "ACTIVE" }}>
              Approve
            </ActionButton>
          )}
          {shop.status !== "SUSPENDED" && (
            <ActionButton url={`/api/admin/shops/${shop.id}`} method="PATCH" payload={{ status: "SUSPENDED" }} confirm={`Suspend ${shop.name}?`}>
              Suspend
            </ActionButton>
          )}
        </div>
      ))}
    </div>
  );
}
