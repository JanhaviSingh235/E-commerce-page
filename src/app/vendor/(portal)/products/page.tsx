import Link from "next/link";
import { ActionButton } from "@/components/client";
import { Empty, ProductImage } from "@/components/ui";
import { CsvImport, StockControls } from "@/components/vendor";
import { prisma } from "@/lib/db";
import { LOW_STOCK, money } from "@/lib/format";
import { pageVendor } from "@/lib/session";

export default async function InventoryPage() {
  const { shop } = await pageVendor("/vendor/products");
  const products = await prisma.product.findMany({
    where: { shopId: shop.id, archivedAt: null },
    orderBy: { title: "asc" },
  });
  const suspended = shop.status === "SUSPENDED";

  return (
    <div className="flex flex-col gap-3">
      {!suspended && (
        <>
          <div className="flex justify-end">
            <Link href="/vendor/products/new" className="btn">Add product</Link>
          </div>
          <CsvImport />
        </>
      )}
      {products.length === 0 && <Empty>No products yet.</Empty>}
      {products.map((p) => (
        <div key={p.id} className="card flex flex-wrap items-center gap-4">
          <ProductImage src={p.imageUrl} alt="" className="h-14 w-16 rounded-lg" />
          <div className="mr-auto">
            <p className="font-semibold">{p.title}</p>
            <p className="text-sm text-stone-600">
              {p.sku} · {money(p.priceMinor)}
              {!p.isActive && " · hidden"}
              {p.stock <= LOW_STOCK && <span className="font-medium text-amber-700"> · low stock</span>}
            </p>
          </div>
          <StockControls productId={p.id} stock={p.stock} disabled={suspended} />
          {!suspended && (
            <div className="flex gap-2">
              <ActionButton url={`/api/vendor/products/${p.id}`} method="PATCH" payload={{ isActive: !p.isActive }}>
                {p.isActive ? "Hide" : "Show"}
              </ActionButton>
              <Link href={`/vendor/products/${p.id}`} className="btn-secondary">Edit</Link>
              <ActionButton url={`/api/vendor/products/${p.id}`} method="DELETE" confirm={`Delete ${p.title}?`}>
                Delete
              </ActionButton>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
