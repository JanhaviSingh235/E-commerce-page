import Link from "next/link";
import { JsonForm } from "@/components/client";
import { safeNext } from "@/lib/format";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  return (
    <div className="card mx-auto flex max-w-sm flex-col gap-3">
      <h1 className="text-xl font-bold">Sign in</h1>
      <JsonForm url="/api/auth/login" redirectTo={next} submit="Sign in">
        <label className="label">
          Email
          <input name="email" type="email" className="input" required autoComplete="email" />
        </label>
        <label className="label">
          Password
          <input name="password" type="password" className="input" required autoComplete="current-password" />
        </label>
      </JsonForm>
      <p className="text-sm">
        New here?{" "}
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="text-emerald-800 underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
