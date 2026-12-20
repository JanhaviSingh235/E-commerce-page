import { cookies } from "next/headers";
import type { Point } from "./format";

export async function buyerLocation(): Promise<Point | null> {
  const [lat, lng] = ((await cookies()).get("geo")?.value ?? "").split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}
