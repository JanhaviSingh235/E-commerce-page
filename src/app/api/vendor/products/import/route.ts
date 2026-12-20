import { z } from "zod";
import { route } from "@/lib/api";
import { CSV_HEADERS, parseCsv } from "@/lib/csv";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiVendor } from "@/lib/session";
import { productSchema } from "@/lib/validation";

const MAX_ROWS = 500;

const rowSchema = productSchema
  .pick({ sku: true, title: true, description: true, price: true })
  .extend({
    // A blank cell must not silently become 0 stock.
    stock: z.string().trim().min(1, "Required").pipe(z.coerce.number<string>().int().min(0).max(1_000_000)),
    category: z.string().trim().toLowerCase(),
    active: z.string().trim().toLowerCase().pipe(z.enum(["true", "false", "yes", "no", "1", "0", ""])),
  });

/** Upserts by SKU. All rows are validated first; one bad row rejects the whole file. */
export const POST = route(async (req) => {
  const { shop } = await apiVendor({ write: true });
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) throw new AppError("Attach a CSV file");
  if (file.size > 512 * 1024) throw new AppError("The file is larger than 512 KB");

  const [header, ...rows] = parseCsv(await file.text());
  const columns = header?.map((h) => h.trim().toLowerCase()) ?? [];
  const missing = CSV_HEADERS.filter((h) => !columns.includes(h));
  if (missing.length) throw new AppError(`Missing columns: ${missing.join(", ")}`);
  if (rows.length === 0) throw new AppError("The file has no data rows");
  if (rows.length > MAX_ROWS) throw new AppError(`At most ${MAX_ROWS} rows per file`);

  const categories = new Map((await prisma.category.findMany()).map((c) => [c.slug, c.id]));
  const errors: string[] = [];
  const seen = new Set<string>();
  const valid = rows.flatMap((cells, index) => {
    const record = Object.fromEntries(columns.map((column, i) => [column, cells[i] ?? ""]));
    const result = rowSchema.safeParse(record);
    const line = `Row ${index + 2}`;
    if (!result.success) {
      const issue = result.error.issues[0];
      errors.push(`${line}: ${issue.path.join(".")} ${issue.message}`);
      return [];
    }
    const { category, active, price, ...data } = result.data;
    const categoryId = categories.get(category);
    if (!categoryId) errors.push(`${line}: unknown category "${category}" (use ${[...categories.keys()].join(", ")})`);
    if (seen.has(data.sku)) errors.push(`${line}: duplicate SKU ${data.sku}`);
    seen.add(data.sku);
    if (!categoryId) return [];
    return [{ ...data, categoryId, priceMinor: Math.round(price * 100), isActive: !["false", "no", "0"].includes(active) }];
  });
  if (errors.length) throw new AppError(errors.slice(0, 5).join("; "));

  await prisma.$transaction(
    valid.map((data) =>
      prisma.product.upsert({
        where: { shopId_sku: { shopId: shop.id, sku: data.sku } },
        create: { ...data, shopId: shop.id },
        update: data,
      }),
    ),
  );
  return { imported: valid.length };
});
