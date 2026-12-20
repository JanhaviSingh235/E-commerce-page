const tones: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  PENDING_APPROVAL: "bg-amber-100 text-amber-800",
  PAID: "bg-sky-100 text-sky-800",
  PACKED: "bg-violet-100 text-violet-800",
  SHIPPED: "bg-emerald-100 text-emerald-800",
  FULFILLED: "bg-emerald-100 text-emerald-800",
  ACTIVE: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-100 text-red-800",
  SUSPENDED: "bg-red-100 text-red-800",
};

export function Badge({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tones[status] ?? "bg-stone-100"}`}>
      {status.replace("_", " ")}
    </span>
  );
}

export function StockTag({ stock }: { stock: number }) {
  const [tone, label] =
    stock === 0
      ? ["text-red-700", "Out of stock"]
      : stock <= 5
        ? ["text-amber-700", `Only ${stock} left`]
        : ["text-emerald-700", `${stock} in stock`];
  return <span className={`text-sm font-medium ${tone}`}>{label}</span>;
}

export function ProductImage({ src, alt, className = "" }: { src: string | null; alt: string; className?: string }) {
  if (!src) {
    return <div className={`flex items-center justify-center bg-stone-100 text-sm text-stone-500 ${className}`}>No image</div>;
  }
  // Uploads are added at runtime and may later live on another host, so a plain img is used.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={`object-cover ${className}`} />;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="card py-10 text-center text-stone-600">{children}</p>;
}
