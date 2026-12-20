import { route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { apiVendor } from "@/lib/session";
import { detectImage, MAX_IMAGE_BYTES, storage } from "@/lib/storage";

export const POST = route(async (req) => {
  await apiVendor({ write: true });
  if (Number(req.headers.get("content-length")) > MAX_IMAGE_BYTES + 10_000) {
    throw new AppError("Images must be 3 MB or smaller", 413);
  }
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) throw new AppError("Attach an image");
  if (file.size > MAX_IMAGE_BYTES) throw new AppError("Images must be 3 MB or smaller", 413);

  const data = Buffer.from(await file.arrayBuffer());
  const { ext, type } = detectImage(data);
  return { url: await storage().save(data, ext, type) };
});
