import { prisma } from "./db";
import { AppError } from "./errors";

/** Ownership check: another shop's product looks exactly like a missing one. */
export async function ownedProduct(shopId: string, id: string) {
  const product = await prisma.product.findFirst({ where: { id, shopId, archivedAt: null } });
  if (!product) throw new AppError("Product not found", 404);
  return product;
}

export async function assertCategory(id: string) {
  if (!(await prisma.category.findUnique({ where: { id } }))) throw new AppError("Unknown category");
}
