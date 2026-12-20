import Link from "next/link";

export default function NotFound() {
  return (
    <p className="card py-10 text-center">
      That page does not exist. <Link href="/" className="text-emerald-800 underline">Back to the store</Link>
    </p>
  );
}
