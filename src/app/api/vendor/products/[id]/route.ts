import { body, route, type IdContext } from "@/lib/api";
import { prisma } from "@/lib/db";
import { assertCategory, ownedProduct } from "@/lib/products";
import { apiVendor } from "@/lib/session";
import { productPatchSchema } from "@/lib/validation";

export const PATCH = route<IdContext>(async (req, { params }) => {
  const { shop } = await apiVendor({ write: true });
  const product = await ownedProduct(shop.id, (await params).id);
  const { price, ...data } = await body(req, productPatchSchema);
  if (data.categoryId) await assertCategory(data.categoryId);
  await prisma.product.update({
    where: { id: product.id },
    data: { ...data, priceMinor: price === undefined ? undefined : Math.round(price * 100) },
  });
});

export const DELETE = route<IdContext>(async (_req, { params }) => {
  const { shop } = await apiVendor({ write: true });
  const product = await ownedProduct(shop.id, (await params).id);
  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { productId: product.id } }),
    prisma.product.update({
      where: { id: product.id },
      // Renaming the SKU frees it for reuse.
      data: { archivedAt: new Date(), isActive: false, sku: `${product.sku}~${product.id}` },
    }),
  ]);
});
