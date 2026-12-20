import { ProductForm } from "@/components/vendor";
import { prisma } from "@/lib/db";
import { pageVendor } from "@/lib/session";

export default async function NewProductPage() {
  await pageVendor("/vendor/products/new");
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
  return (
    <ProductForm
      categories={categories}
      initial={{ title: "", sku: "", description: "", price: "", stock: "", categoryId: "", imageUrl: null, isActive: true }}
    />
  );
}
