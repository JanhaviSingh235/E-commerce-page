import { redirect } from "next/navigation";
import { JsonForm } from "@/components/client";
import { getCart } from "@/lib/cart";
import { env } from "@/lib/env";
import { money } from "@/lib/format";
import { pageUser } from "@/lib/session";

export default async function CheckoutPage() {
  const user = await pageUser("/checkout");
  const { lines, totalMinor, hasIssues } = await getCart(user.id);
  if (lines.length === 0 || hasIssues) redirect("/cart");

  const byShop = Map.groupBy(lines, (l) => l.product.shop.name);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="card">
        <h1 className="mb-3 text-xl font-bold">Delivery details</h1>
        <JsonForm url="/api/checkout" submit={`Pay ${money(totalMinor)}`}>
          <label className="label">
            Name
            <input name="contactName" className="input" defaultValue={user.name} required maxLength={80} />
          </label>
          <label className="label">
            Phone
            <input name="phone" type="tel" className="input" required />
          </label>
          <label className="label">
            Delivery address or pickup note
            <textarea name="address" className="input" rows={3} required maxLength={500} />
          </label>
          <p className="text-xs text-stone-500">
            {env.paymentMode === "mock" && "Demo mode: no real payment is taken."}
            {env.paymentMode === "stripe" && "You will pay securely on Stripe."}
            {env.paymentMode === "disabled" && "Checkout is not available right now."}
          </p>
        </JsonForm>
      </div>
      <div className="flex flex-col gap-3">
        {[...byShop].map(([shopName, items]) => (
          <div key={shopName} className="card">
            <h2 className="font-semibold">{shopName}</h2>
            {items.map(({ product, quantity }) => (
              <p key={product.id} className="flex justify-between text-sm">
                <span>{product.title} × {quantity}</span>
                <span>{money(product.priceMinor * quantity)}</span>
              </p>
            ))}
          </div>
        ))}
        <p className="text-right text-lg font-bold">Total: {money(totalMinor)}</p>
      </div>
    </div>
  );
}
