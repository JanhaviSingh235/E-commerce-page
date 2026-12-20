import { route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { apiVendor } from "@/lib/session";

export const GET = route(async () => {
  const { shop } = await apiVendor();
  return prisma.vendorOrder.findMany({
    where: { shopId: shop.id },
    include: { items: true, order: { select: { contactName: true, phone: true, address: true, status: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
});
