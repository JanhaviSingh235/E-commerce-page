"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card flex flex-col items-center gap-3 py-10">
      <p>Something went wrong. Check that the database is running.</p>
      <button className="btn" onClick={reset}>Try again</button>
    </div>
  );
}
