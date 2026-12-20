import { body, route, type IdContext } from "@/lib/api";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { ownedProduct } from "@/lib/products";
import { apiVendor } from "@/lib/session";
import { stockSchema } from "@/lib/validation";

export const POST = route<IdContext>(async (req, { params }) => {
  const { shop } = await apiVendor({ write: true });
  const { id } = await ownedProduct(shop.id, (await params).id);
  const change = await body(req, stockSchema);

  if ("set" in change) {
    await prisma.product.update({ where: { id }, data: { stock: change.set } });
  } else {
    // Relative and conditional, so it composes with sales happening at the same moment.
    const updated = await prisma.product.updateMany({
      where: { id, stock: { gte: -change.delta } },
      data: { stock: { increment: change.delta } },
    });
    if (updated.count === 0) throw new AppError("Stock cannot go below zero", 409);
  }
  const { stock } = await prisma.product.findUniqueOrThrow({ where: { id } });
  return { stock };
});
