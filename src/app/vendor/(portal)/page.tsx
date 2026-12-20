import Link from "next/link";
import { prisma } from "@/lib/db";
import { LOW_STOCK, money } from "@/lib/format";
import { pageVendor } from "@/lib/session";

export default async function VendorDashboard() {
  const { shop } = await pageVendor();
  const active = { shopId: shop.id, isActive: true, archivedAt: null };
  const [activeSkus, lowStock, revenue, pending] = await Promise.all([
    prisma.product.count({ where: active }),
    prisma.product.findMany({ where: { ...active, stock: { lte: LOW_STOCK } }, orderBy: { stock: "asc" } }),
    prisma.vendorOrder.aggregate({
      where: { shopId: shop.id, status: { in: ["PAID", "PACKED", "SHIPPED"] } },
      _sum: { subtotalMinor: true },
    }),
    prisma.vendorOrder.count({ where: { shopId: shop.id, status: { in: ["PAID", "PACKED"] } } }),
  ]);

  const cards = [
    { label: "Active SKUs", value: activeSkus, href: "/vendor/products" },
    { label: "Low-stock alerts", value: lowStock.length, href: "/vendor/products" },
    { label: "Revenue (paid orders)", value: money(revenue._sum.subtotalMinor ?? 0), href: "/vendor/orders" },
    { label: "Orders to fulfil", value: pending, href: "/vendor/orders" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.label} href={card.href} className="card hover:border-emerald-600">
            <p className="text-sm text-stone-600">{card.label}</p>
            <p className="text-2xl font-bold">{card.value}</p>
          </Link>
        ))}
      </div>
      {lowStock.length > 0 && (
        <div className="card">
          <h2 className="mb-2 font-semibold">Restock soon</h2>
          {lowStock.map((p) => (
            <p key={p.id} className="flex justify-between text-sm">
              <Link href={`/vendor/products/${p.id}`} className="hover:underline">{p.title} ({p.sku})</Link>
              <span className="font-semibold text-amber-700">{p.stock} left</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
