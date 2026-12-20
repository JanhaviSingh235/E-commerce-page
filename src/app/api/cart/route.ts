import { body, route } from "@/lib/api";
import { getCart, updateCart } from "@/lib/cart";
import { getCurrentUser } from "@/lib/session";
import { cartSchema } from "@/lib/validation";

export const GET = route(async () => {
  const user = await getCurrentUser();
  const cart = await getCart(user?.id ?? null);
  return {
    totalMinor: cart.totalMinor,
    lines: cart.lines.map(({ product, quantity, issue }) => ({
      productId: product.id,
      title: product.title,
      priceMinor: product.priceMinor,
      stock: product.stock,
      quantity,
      issue,
    })),
  };
});

export const POST = route(async (req) => {
  const { productId, quantity, mode } = await body(req, cartSchema);
  const user = await getCurrentUser();
  await updateCart(user?.id ?? null, productId, quantity, mode);
});
