import Link from "next/link";
import { redirect } from "next/navigation";
import { JsonForm } from "@/components/client";
import { getCurrentUser } from "@/lib/session";

export default async function VendorRegisterPage() {
  const user = await getCurrentUser();
  if (user?.shop) redirect("/vendor");
  if (user?.role === "ADMIN") redirect("/admin");

  return (
    <div className="card mx-auto flex max-w-xl flex-col gap-3">
      <h1 className="text-xl font-bold">Open your shop</h1>
      {!user && (
        <p className="text-sm">
          Already have an account?{" "}
          <Link href="/login?next=/vendor/register" className="text-emerald-800 underline">Sign in first</Link>
        </p>
      )}
      <JsonForm url="/api/auth/vendor-register" redirectTo="/vendor" submit="Create shop">
        {!user && (
          <>
            <label className="label">Your name<input name="name" className="input" required maxLength={80} /></label>
            <label className="label">Email<input name="email" type="email" className="input" required /></label>
            <label className="label">
              Password (8+ characters)
              <input name="password" type="password" className="input" required minLength={8} maxLength={72} autoComplete="new-password" />
            </label>
          </>
        )}
        <label className="label">Store name<input name="shopName" className="input" required maxLength={80} /></label>
        <label className="label">Description<textarea name="description" className="input" rows={3} required maxLength={1000} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">City<input name="city" className="input" required maxLength={80} /></label>
          <label className="label">Area<input name="area" className="input" required maxLength={80} /></label>
          <label className="label">Latitude (optional)<input name="latitude" type="number" step="any" min={-90} max={90} className="input" /></label>
          <label className="label">Longitude (optional)<input name="longitude" type="number" step="any" min={-180} max={180} className="input" /></label>
        </div>
        <label className="label">Pickup / delivery note<input name="pickupNote" className="input" maxLength={300} /></label>
        <label className="label">GST / tax number (optional)<input name="taxId" className="input" maxLength={30} /></label>
      </JsonForm>
    </div>
  );
}
