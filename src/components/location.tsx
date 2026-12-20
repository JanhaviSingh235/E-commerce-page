"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Stores a rounded position in a cookie so the server can show distances. */
export function UseMyLocation({ active }: { active: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");

  function toggle() {
    if (active) {
      document.cookie = "geo=; path=/; max-age=0";
      router.refresh();
      return;
    }
    if (!navigator.geolocation) return setError("Location is not supported");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        document.cookie = `geo=${coords.latitude.toFixed(3)},${coords.longitude.toFixed(3)}; path=/; max-age=86400; samesite=lax`;
        router.refresh();
      },
      () => setError("Could not get your location"),
    );
  }

  return (
    <span className="flex items-center gap-2">
      <button type="button" className="btn-secondary" onClick={toggle}>
        {active ? "Hide distances" : "Show distance to shops"}
      </button>
      {error && <span className="text-sm text-red-700">{error}</span>}
    </span>
  );
}
