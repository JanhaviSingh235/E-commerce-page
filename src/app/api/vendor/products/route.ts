import { body, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { assertCategory } from "@/lib/products";
import { apiVendor } from "@/lib/session";
import { productSchema } from "@/lib/validation";

export const GET = route(async () => {
  const { shop } = await apiVendor();
  return prisma.product.findMany({ where: { shopId: shop.id, archivedAt: null }, orderBy: { title: "asc" } });
});

export const POST = route(async (req) => {
  const { shop } = await apiVendor({ write: true });
  const { price, ...data } = await body(req, productSchema);
  await assertCategory(data.categoryId);
  const product = await prisma.product.create({
    data: { ...data, priceMinor: Math.round(price * 100), shopId: shop.id },
  });
  return { id: product.id };
});
