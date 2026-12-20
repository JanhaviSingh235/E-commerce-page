import { z } from "zod";

const text = (max: number) => z.string().trim().min(1, "Required").max(max);
const optionalText = (max: number) => z.string().trim().max(max).default("");
const coordinate = (limit: number) =>
  z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : Number(v)),
    z.number().min(-limit).max(limit).nullable(),
  );

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(200)),
  password: z.string().min(1).max(72),
});

export const accountSchema = credentialsSchema.extend({
  name: text(80),
  // bcrypt ignores everything after 72 bytes
  password: z.string().min(8, "Use at least 8 characters").max(72),
});

export const shopSchema = z.object({
  shopName: text(80),
  description: text(1000),
  city: text(80),
  area: text(80),
  pickupNote: optionalText(300),
  taxId: z.string().trim().max(30).optional(),
  latitude: coordinate(90),
  longitude: coordinate(180),
});

const stock = z.coerce.number().int().min(0).max(1_000_000);
/** Price in major units, e.g. 249.50 */
const price = z.coerce.number().positive().max(10_000_000);

export const productSchema = z.object({
  title: text(120),
  sku: z.string().trim().min(1).max(40).regex(/^[\w\-.]+$/, "Letters, numbers, - _ . only"),
  description: optionalText(2000),
  price,
  stock,
  categoryId: text(40),
  imageUrl: z
    .string()
    .max(300)
    // A local upload or seed image, or a file in a public Vercel Blob store.
    .regex(
      /^(\/(uploads|seed)|https:\/\/[a-zA-Z0-9-]+\.public\.blob\.vercel-storage\.com\/uploads)\/[\w\-.]+$/,
      "Upload the image first",
    )
    .nullable()
    .default(null),
  isActive: z.boolean().default(true),
});

/** Partial update. Built without defaults so that omitted fields stay untouched. */
export const productPatchSchema = z.object({
  title: productSchema.shape.title.optional(),
  sku: productSchema.shape.sku.optional(),
  description: z.string().trim().max(2000).optional(),
  price: price.optional(),
  stock: stock.optional(),
  categoryId: productSchema.shape.categoryId.optional(),
  imageUrl: productSchema.shape.imageUrl.unwrap().optional(),
  isActive: z.boolean().optional(),
});

export const stockSchema = z.union([
  z.object({ delta: z.number().int().min(-1000).max(1000) }),
  z.object({ set: z.number().int().min(0).max(1_000_000) }),
]);

export const cartSchema = z.object({
  productId: text(40),
  quantity: z.number().int().min(0).max(999),
  mode: z.enum(["add", "set"]).default("set"),
});

export const checkoutSchema = z.object({
  contactName: text(80),
  phone: z.string().trim().regex(/^\+?[\d\s\-]{7,20}$/, "Enter a valid phone number"),
  address: text(500),
});
