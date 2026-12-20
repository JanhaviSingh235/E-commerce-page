import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/client";
import { cartCount } from "@/lib/cart";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bazaar — shop from local stores",
  description: "A multi-vendor marketplace for neighbourhood shops.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const count = await cartCount(user?.id ?? null);

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        {env.paymentMode === "mock" && (
          <p className="bg-amber-100 px-4 py-1 text-center text-xs font-medium text-amber-900">
            Demo mode: payments are simulated and no money is charged.
          </p>
        )}
        <header className="border-b border-stone-200 bg-white">
          <nav className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-sm">
            <Link href="/" className="mr-auto text-lg font-bold text-emerald-800">
              Bazaar
            </Link>
            <Link href="/cart">Cart ({count})</Link>
            {user && <Link href="/orders">My orders</Link>}
            {user?.role === "VENDOR" && <Link href="/vendor">My shop</Link>}
            {user?.role === "ADMIN" && <Link href="/admin">Admin</Link>}
            {user?.role !== "VENDOR" && user?.role !== "ADMIN" && <Link href="/vendor/register">Sell on Bazaar</Link>}
            {user ? (
              <>
                <span className="text-stone-500">{user.name}</span>
                <ActionButton url="/api/auth/logout" redirectTo="/">
                  Sign out
                </ActionButton>
              </>
            ) : (
              <Link href="/login" className="btn-secondary">
                Sign in
              </Link>
            )}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <footer className="py-6 text-center text-xs text-stone-500">Bazaar · supporting neighbourhood shops</footer>
      </body>
    </html>
  );
}
