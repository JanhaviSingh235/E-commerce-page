import Link from "next/link";
import { Badge } from "@/components/ui";
import { pageVendor } from "@/lib/session";

// Each page also calls pageVendor(): a layout alone is not re-run on client navigation.
export default async function VendorLayout({ children }: { children: React.ReactNode }) {
  const { shop } = await pageVendor();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 pb-3">
        <h1 className="text-2xl font-bold">{shop.name}</h1>
        <Badge status={shop.status} />
        <nav className="ml-auto flex gap-4 text-sm font-medium">
          <Link href="/vendor">Dashboard</Link>
          <Link href="/vendor/products">Inventory</Link>
          <Link href="/vendor/orders">Orders</Link>
        </nav>
      </div>
      {shop.status === "PENDING_APPROVAL" && (
        <p className="card border-amber-300">Your shop is awaiting approval. You can add products now; buyers will see them once approved.</p>
      )}
      {shop.status === "SUSPENDED" && (
        <p className="card border-red-300">Your shop is suspended. Products are hidden and read-only. Please still fulfil paid orders.</p>
      )}
      {children}
    </div>
  );
}
