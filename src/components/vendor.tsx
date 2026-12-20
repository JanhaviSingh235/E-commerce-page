"use client";

import { useState, type FormEvent } from "react";
import { api, ErrorText, useAction } from "./client";
import { ProductImage } from "./ui";

export function StockControls({ productId, stock, disabled }: { productId: string; stock: number; disabled: boolean }) {
  const { run, busy, error } = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  const change = (payload: { delta: number } | { set: number }) =>
    run(() => api(`/api/vendor/products/${productId}/stock`, "POST", payload));
  const off = busy || disabled;
  const [saved, setSaved] = useState(false);

  // Drop the typed value only once the refreshed stock has arrived, so the old number never flashes.
  if (saved && !busy) {
    setSaved(false);
    setDraft(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (draft === null || draft === "") return setDraft(null);
    if (await change({ set: Number(draft) })) setSaved(true);
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <button type="button" className="btn-secondary" aria-label="Remove one" disabled={off || stock === 0} onClick={() => change({ delta: -1 })}>
          −1
        </button>
        <input
          type="number"
          min={0}
          aria-label="Stock quantity"
          className="input w-20 text-center"
          disabled={off}
          value={draft ?? stock}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="button" className="btn-secondary" aria-label="Add one" disabled={off} onClick={() => change({ delta: 1 })}>
          +1
        </button>
        {draft !== null && <button className="btn" disabled={off}>Save</button>}
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

export type ProductValues = {
  id?: string;
  title: string;
  sku: string;
  description: string;
  price: number | "";
  stock: number | "";
  categoryId: string;
  imageUrl: string | null;
  isActive: boolean;
};

export function ProductForm({ initial, categories }: { initial: ProductValues; categories: { id: string; name: string }[] }) {
  const { run, busy, error, router } = useAction();
  const [imageUrl, setImageUrl] = useState(initial.imageUrl);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function upload(file: File) {
    const form = new FormData();
    form.set("file", file);
    setUploading(true);
    setUploadError("");
    try {
      setImageUrl((await api<{ url: string }>("/api/vendor/upload", "POST", form)).url);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      ...Object.fromEntries(data),
      imageUrl,
      isActive: data.get("isActive") === "on",
    };
    // Leave stock out unless it was edited, so saving does not undo sales made meanwhile.
    if (initial.id && Number(payload.stock) === initial.stock) delete payload.stock;
    const url = initial.id ? `/api/vendor/products/${initial.id}` : "/api/vendor/products";
    if (await run(() => api(url, initial.id ? "PATCH" : "POST", payload))) router.push("/vendor/products");
  }

  return (
    <form onSubmit={submit} className="card grid max-w-2xl gap-3 sm:grid-cols-2">
      <label className="label sm:col-span-2">Title<input name="title" className="input" required maxLength={120} defaultValue={initial.title} /></label>
      <label className="label">SKU<input name="sku" className="input" required maxLength={40} pattern="[\w\-.]+" defaultValue={initial.sku} /></label>
      <label className="label">
        Category
        <select name="categoryId" className="input" required defaultValue={initial.categoryId}>
          <option value="">Choose…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <label className="label">Price (₹)<input name="price" type="number" step="0.01" min="0.01" className="input" required defaultValue={initial.price} /></label>
      <label className="label">Stock<input name="stock" type="number" min={0} step={1} className="input" required defaultValue={initial.stock} /></label>
      <label className="label sm:col-span-2">Description<textarea name="description" className="input" rows={4} maxLength={2000} defaultValue={initial.description} /></label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <ProductImage src={imageUrl} alt="Product preview" className="h-24 w-32 rounded-lg" />
        <label className="label">
          Image (JPEG, PNG or WebP, up to 3 MB)
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
        <ErrorText>{uploadError}</ErrorText>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={initial.isActive} /> Visible in the store
      </label>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <ErrorText>{error}</ErrorText>
        <button className="btn" disabled={busy || uploading}>{uploading ? "Uploading…" : "Save product"}</button>
      </div>
    </form>
  );
}

export function CsvImport() {
  const { run, busy, error } = useAction();
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setMessage("");
    const ok = await run(async () => {
      const result = await api<{ imported: number }>("/api/vendor/products/import", "POST", new FormData(form));
      setMessage(`Imported ${result.imported} products.`);
    });
    if (ok) form.reset();
  }

  return (
    <form onSubmit={submit} className="card flex flex-wrap items-center gap-3 text-sm">
      <span className="font-semibold">Bulk import</span>
      {/* A file download from the API, not a page navigation. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/api/vendor/products/template"className="text-emerald-800 underline">Download CSV template</a>
      <input type="file" name="file" accept=".csv,text/csv" required aria-label="CSV file" />
      <button className="btn-secondary" disabled={busy}>Import</button>
      <span className="text-stone-500">Rows with an existing SKU update that product.</span>
      {message && <span className="text-emerald-700">{message}</span>}
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
