import { notFound } from "next/navigation";
import { ProductForm } from "@/components/vendor";
import { prisma } from "@/lib/db";
import { pageVendor } from "@/lib/session";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { shop } = await pageVendor(`/vendor/products/${id}`);
  const product = await prisma.product.findFirst({ where: { id, shopId: shop.id, archivedAt: null } });
  if (!product) notFound();
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });

  return (
    <ProductForm
      categories={categories}
      initial={{
        id: product.id,
        title: product.title,
        sku: product.sku,
        description: product.description,
        price: product.priceMinor / 100,
        stock: product.stock,
        categoryId: product.categoryId,
        imageUrl: product.imageUrl,
        isActive: product.isActive,
      }}
    />
  );
}
