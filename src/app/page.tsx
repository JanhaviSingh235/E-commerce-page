import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { UseMyLocation } from "@/components/location";
import { Empty, ProductImage, StockTag } from "@/components/ui";
import { sellable } from "@/lib/cart";
import { prisma } from "@/lib/db";
import { locationTag, money } from "@/lib/format";
import { buyerLocation } from "@/lib/geo";

const PAGE_SIZE = 12;
type Search = Partial<Record<"q" | "category" | "shop" | "min" | "max" | "sort" | "page", string>>;

export default async function Storefront({ searchParams }: { searchParams: Promise<Search> }) {
  const { q = "", category = "", shop = "", min = "", max = "", sort = "new", page = "1" } = await searchParams;
  const price = (value: string) => (value && Number(value) >= 0 ? Math.round(Number(value) * 100) : undefined);
  const current = Math.max(1, Math.floor(Number(page)) || 1);

  const where: Prisma.ProductWhereInput = {
    ...sellable,
    ...(q && {
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(category && { category: { slug: category } }),
    ...(shop && { shopId: shop }),
    priceMinor: { gte: price(min), lte: price(max) },
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === "price-asc" ? { priceMinor: "asc" } : sort === "price-desc" ? { priceMinor: "desc" } : { createdAt: "desc" };

  const [products, total, categories, shops, location] = await Promise.all([
    prisma.product.findMany({ where, orderBy, include: { shop: true }, take: PAGE_SIZE, skip: (current - 1) * PAGE_SIZE }),
    prisma.product.count({ where }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.shop.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" } }),
    buyerLocation(),
  ]);

  const pageLink = (n: number) => `/?${new URLSearchParams({ q, category, shop, min, max, sort, page: String(n) })}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Shop from stores near you</h1>
          <p className="text-stone-600">{total} products with live stock counts</p>
        </div>
        <UseMyLocation active={location !== null} />
      </div>

      <form className="card grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
        <input name="q" defaultValue={q} placeholder="Search products" aria-label="Search" className="input lg:col-span-2" />
        <select name="category" defaultValue={category} aria-label="Category" className="input">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <select name="shop" defaultValue={shop} aria-label="Shop" className="input">
          <option value="">All shops</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <input name="min" type="number" min={0} defaultValue={min} placeholder="Min" aria-label="Minimum price" className="input" />
          <input name="max" type="number" min={0} defaultValue={max} placeholder="Max" aria-label="Maximum price" className="input" />
        </div>
        <select name="sort" defaultValue={sort} aria-label="Sort" className="input">
          <option value="new">Newest</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
        <div className="flex gap-2">
          <button className="btn flex-1">Filter</button>
          <Link href="/" className="btn-secondary">Reset</Link>
        </div>
      </form>

      {products.length === 0 ? (
        <Empty>No products match your filters.</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <li key={p.id}>
              <Link href={`/products/${p.id}`} className="card flex h-full flex-col gap-1 !p-0 hover:border-emerald-600">
                <ProductImage src={p.imageUrl} alt={p.title} className="aspect-[4/3] w-full rounded-t-xl" />
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <h2 className="font-semibold">{p.title}</h2>
                  <p className="text-lg font-bold">{money(p.priceMinor)}</p>
                  <StockTag stock={p.stock} />
                  <p className="mt-auto text-sm text-stone-600">{p.shop.name}</p>
                  <p className="text-xs text-stone-500">{locationTag(p.shop, location)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-center gap-3 text-sm">
          {current > 1 && <Link className="btn-secondary" href={pageLink(current - 1)}>Previous</Link>}
          <span>Page {current} of {Math.ceil(total / PAGE_SIZE)}</span>
          {current * PAGE_SIZE < total && <Link className="btn-secondary" href={pageLink(current + 1)}>Next</Link>}
        </div>
      )}
    </div>
  );
}
