export function money(minor: number, currency = "inr") {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: currency.toUpperCase() }).format(minor / 100);
}

export function date(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(value);
}

export const LOW_STOCK = 5;

export type Point = { lat: number; lng: number };

export function distanceKm(a: Point, b: Point) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function locationTag(
  shop: { area: string; city: string; latitude: number | null; longitude: number | null },
  from: Point | null,
) {
  const place = `${shop.area}, ${shop.city}`;
  if (!from || shop.latitude === null || shop.longitude === null) return place;
  const km = distanceKm(from, { lat: shop.latitude, lng: shop.longitude });
  return `${place} · ${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
}

/** Only same-site paths may be used as a post-login redirect. */
export function safeNext(value: string | undefined | null, fallback = "/") {
  return value && /^\/(?![/\\])[\w\-./?=&%]*$/.test(value) ? value : fallback;
}
