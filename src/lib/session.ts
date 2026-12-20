import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "./auth";
import { prisma } from "./db";
import { AppError } from "./errors";

/** Role and shop status come from the database on every request, never from the token. */
export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  return prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, name: true, role: true, shop: true },
  });
});

// For API route handlers: throw.

export async function apiUser(role?: Role) {
  const user = await getCurrentUser();
  if (!user) throw new AppError("Please sign in", 401);
  if (role && user.role !== role) throw new AppError("You do not have access to this", 403);
  return user;
}

export async function apiVendor({ write = false } = {}) {
  const user = await apiUser("VENDOR");
  if (!user.shop) throw new AppError("No shop found for this account", 403);
  if (write && user.shop.status === "SUSPENDED") throw new AppError("Your shop is suspended", 403);
  return { user, shop: user.shop };
}

// For pages: redirect.

export async function pageUser(next: string, role?: Role) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (role && user.role !== role) redirect("/");
  return user;
}

export async function pageVendor(next = "/vendor") {
  const user = await pageUser(next);
  if (user.role !== "VENDOR" || !user.shop) redirect("/vendor/register");
  return { user, shop: user.shop };
}
