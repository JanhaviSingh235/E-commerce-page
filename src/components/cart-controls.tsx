"use client";

import { useState } from "react";
import { api, ErrorText, useAction } from "./client";

export function AddToCart({ productId, stock }: { productId: string; stock: number }) {
  const { run, busy, error } = useAction();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  if (stock === 0) return <button className="btn" disabled>Out of stock</button>;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          type="number"
          aria-label="Quantity"
          className="input w-20"
          min={1}
          max={stock}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
        <button
          className="btn"
          disabled={busy || quantity < 1}
          onClick={async () =>
            setAdded(await run(() => api("/api/cart", "POST", { productId, quantity, mode: "add" })))
          }
        >
          Add to cart
        </button>
      </div>
      {added && !error && <p className="text-sm text-emerald-700">Added to your cart.</p>}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function CartLineControls({ productId, quantity, stock }: { productId: string; quantity: number; stock: number }) {
  const { run, busy, error } = useAction();
  const set = (next: number) => run(() => api("/api/cart", "POST", { productId, quantity: next }));
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <button className="btn-secondary" aria-label="Decrease quantity" disabled={busy} onClick={() => set(quantity - 1)}>
          −
        </button>
        <span className="w-8 text-center">{quantity}</span>
        <button className="btn-secondary" aria-label="Increase quantity" disabled={busy || quantity >= stock} onClick={() => set(quantity + 1)}>
          +
        </button>
        <button className="btn-secondary" disabled={busy} onClick={() => set(0)}>
          Remove
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
