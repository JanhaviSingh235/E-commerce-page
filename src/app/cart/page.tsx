import Link from "next/link";
import { CartLineControls } from "@/components/cart-controls";
import { Empty, ProductImage } from "@/components/ui";
import { getCart } from "@/lib/cart";
import { money } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";

export default async function CartPage() {
  const user = await getCurrentUser();
  const { lines, totalMinor, hasIssues } = await getCart(user?.id ?? null);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Your cart</h1>
      {lines.length === 0 ? (
        <Empty>
          Your cart is empty. <Link href="/" className="text-emerald-800 underline">Browse products</Link>
        </Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {lines.map(({ product, quantity, issue }) => (
              <li key={product.id} className="card flex flex-wrap items-center gap-4">
                <ProductImage src={product.imageUrl} alt="" className="h-16 w-20 rounded-lg" />
                <div className="mr-auto">
                  <p className="font-semibold">{product.title}</p>
                  <p className="text-sm text-stone-600">
                    {product.shop.name} · {money(product.priceMinor)}
                  </p>
                  {issue && <p className="text-sm font-medium text-red-700">{issue}</p>}
                </div>
                <CartLineControls productId={product.id} quantity={quantity} stock={product.stock} />
                <p className="w-28 text-right font-semibold">{money(product.priceMinor * quantity)}</p>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-end gap-4">
            <p className="text-lg font-bold">Total: {money(totalMinor)}</p>
            {hasIssues ? (
              <button className="btn" disabled>Fix items to continue</button>
            ) : (
              <Link href="/checkout" className="btn">Checkout</Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
