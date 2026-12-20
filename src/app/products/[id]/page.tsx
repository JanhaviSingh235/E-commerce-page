import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/cart-controls";
import { ProductImage, StockTag } from "@/components/ui";
import { sellable } from "@/lib/cart";
import { prisma } from "@/lib/db";
import { locationTag, money } from "@/lib/format";
import { buyerLocation } from "@/lib/geo";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = await prisma.product.findFirst({
    where: { id: (await params).id, ...sellable },
    include: { shop: true, category: true },
  });
  if (!product) notFound();
  const location = await buyerLocation();

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <ProductImage src={product.imageUrl} alt={product.title} className="aspect-[4/3] w-full rounded-xl" />
      <div className="flex flex-col gap-3">
        <Link href={`/?category=${product.category.slug}`} className="text-sm text-emerald-800">
          {product.category.name}
        </Link>
        <h1 className="text-3xl font-bold">{product.title}</h1>
        <p className="text-2xl font-bold">{money(product.priceMinor)}</p>
        <StockTag stock={product.stock} />
        <AddToCart productId={product.id} stock={product.stock} />
        <p className="whitespace-pre-line text-stone-700">{product.description}</p>
        <div className="card">
          <Link href={`/?shop=${product.shop.id}`} className="font-semibold hover:underline">
            {product.shop.name}
          </Link>
          <p className="text-sm text-stone-600">{locationTag(product.shop, location)}</p>
          {product.shop.pickupNote && <p className="mt-1 text-sm text-stone-600">{product.shop.pickupNote}</p>}
        </div>
      </div>
    </div>
  );
}
