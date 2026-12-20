import { cookies } from "next/headers";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { AppError } from "./errors";

const COOKIE = "guest_cart";
const MAX_LINES = 30; // keeps the cookie well under 4 KB
type Entry = [productId: string, quantity: number];

export const sellable = {
  isActive: true,
  archivedAt: null,
  shop: { status: "ACTIVE" },
} satisfies Prisma.ProductWhereInput;

async function readGuest(): Promise<Entry[]> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is Entry => Array.isArray(e) && typeof e[0] === "string" && Number.isInteger(e[1]) && e[1] > 0)
      .slice(0, MAX_LINES);
  } catch {
    return [];
  }
}

async function writeGuest(entries: Entry[]) {
  (await cookies()).set(COOKIE, JSON.stringify(entries), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

async function entriesFor(userId: string | null): Promise<Entry[]> {
  if (!userId) return readGuest();
  const items = await prisma.cartItem.findMany({ where: { userId }, orderBy: { id: "asc" } });
  return items.map((i) => [i.productId, i.quantity]);
}

export async function getCart(userId: string | null) {
  const entries = await entriesFor(userId);
  const products = await prisma.product.findMany({
    where: { id: { in: entries.map(([id]) => id) } },
    include: { shop: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = entries.flatMap(([productId, quantity]) => {
    const product = byId.get(productId);
    if (!product) return [];
    const available = product.isActive && !product.archivedAt && product.shop.status === "ACTIVE";
    const issue = !available
      ? "No longer available"
      : product.stock === 0
        ? "Out of stock"
        : quantity > product.stock
          ? `Only ${product.stock} left`
          : null;
    return [{ product, quantity, issue }];
  });
  const totalMinor = lines.reduce((sum, l) => sum + (l.issue ? 0 : l.quantity * l.product.priceMinor), 0);
  return { lines, totalMinor, hasIssues: lines.some((l) => l.issue) };
}

export async function cartCount(userId: string | null) {
  return (await entriesFor(userId)).reduce((sum, [, q]) => sum + q, 0);
}

export async function updateCart(userId: string | null, productId: string, quantity: number, mode: "add" | "set") {
  const entries = await entriesFor(userId);
  const current = entries.find(([id]) => id === productId)?.[1] ?? 0;
  const next = mode === "add" ? current + quantity : quantity;

  if (next > 0) {
    const product = await prisma.product.findFirst({ where: { id: productId, ...sellable } });
    if (!product) throw new AppError("This product is not available", 404);
    // Lowering a quantity is always allowed, even if stock has since dropped further.
    if (next > product.stock && next > current) {
      throw new AppError(product.stock === 0 ? "Out of stock" : `Only ${product.stock} in stock`, 409);
    }
    if (current === 0 && entries.length >= MAX_LINES) throw new AppError("Your cart is full");
  }

  if (userId) {
    const where = { userId_productId: { userId, productId } };
    if (next <= 0) await prisma.cartItem.deleteMany({ where: { userId, productId } });
    else await prisma.cartItem.upsert({ where, create: { userId, productId, quantity: next }, update: { quantity: next } });
  } else {
    const rest = entries.filter(([id]) => id !== productId);
    await writeGuest(next > 0 ? [...rest, [productId, next]] : rest);
  }
}

/** Adds the guest cookie's lines to the account cart, capped at current stock. */
export async function mergeGuestCart(userId: string) {
  const guest = await readGuest();
  if (guest.length === 0) return;
  const products = await prisma.product.findMany({
    where: { id: { in: guest.map(([id]) => id) }, ...sellable },
  });
  for (const [productId, quantity] of guest) {
    const product = products.find((p) => p.id === productId);
    if (!product) continue;
    const where = { userId_productId: { userId, productId } };
    const existing = (await prisma.cartItem.findUnique({ where }))?.quantity ?? 0;
    const merged = Math.max(existing, Math.min(existing + quantity, product.stock));
    if (merged > 0) {
      await prisma.cartItem.upsert({ where, create: { userId, productId, quantity: merged }, update: { quantity: merged } });
    }
  }
  (await cookies()).delete(COOKIE);
}
