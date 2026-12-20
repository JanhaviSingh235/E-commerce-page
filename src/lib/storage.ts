import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { AppError } from "./errors";

export interface StorageAdapter {
  /** Stores the file and returns the URL it can be read from. */
  save(data: Buffer, extension: string, contentType: string): Promise<string>;
}

export const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

const local: StorageAdapter = {
  async save(data, extension) {
    await mkdir(UPLOAD_DIR, { recursive: true });
    const name = `${randomUUID()}.${extension}`;
    await writeFile(path.join(UPLOAD_DIR, name), data);
    return `/uploads/${name}`;
  },
};

const vercelBlob: StorageAdapter = {
  async save(data, extension, contentType) {
    // The SDK authenticates with either a read-write token or the connected store's OIDC identity.
    if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
      throw new AppError("Image storage is not configured: connect a Vercel Blob store", 503);
    }
    const { url } = await put(`uploads/${randomUUID()}.${extension}`, data, { access: "public", contentType });
    return url;
  },
};

// To use S3 or Cloudinary, implement StorageAdapter, register it here, set STORAGE_DRIVER,
// and widen the imageUrl rule in validation.ts to accept the new host.
const adapters: Record<string, StorageAdapter> = { local, "vercel-blob": vercelBlob };

export function storage(): StorageAdapter {
  // Vercel's filesystem is read-only, so local disk is only the default for development.
  const onVercel = process.env.VERCEL || process.env.BLOB_READ_WRITE_TOKEN;
  const driver = process.env.STORAGE_DRIVER || (onVercel ? "vercel-blob" : "local");
  const adapter = adapters[driver];
  if (!adapter) throw new Error(`Unknown STORAGE_DRIVER "${driver}"`);
  return adapter;
}

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

/** Identifies the image by its bytes; the client's filename and MIME type are not trusted. */
export function detectImage(data: Buffer) {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { ext: "jpg", type: "image/jpeg" };
  if (data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { ext: "png", type: "image/png" };
  if (data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  throw new AppError("Only JPEG, PNG or WebP images are allowed");
}
