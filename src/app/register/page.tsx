import { JsonForm } from "@/components/client";
import { safeNext } from "@/lib/format";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  return (
    <div className="card mx-auto flex max-w-sm flex-col gap-3">
      <h1 className="text-xl font-bold">Create a buyer account</h1>
      <JsonForm url="/api/auth/register" redirectTo={next} submit="Create account">
        <label className="label">
          Name
          <input name="name" className="input" required maxLength={80} autoComplete="name" />
        </label>
        <label className="label">
          Email
          <input name="email" type="email" className="input" required autoComplete="email" />
        </label>
        <label className="label">
          Password (8+ characters)
          <input name="password" type="password" className="input" required minLength={8} maxLength={72} autoComplete="new-password" />
        </label>
      </JsonForm>
    </div>
  );
}
