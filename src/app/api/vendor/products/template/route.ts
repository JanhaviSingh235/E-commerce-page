import { route } from "@/lib/api";
import { CSV_TEMPLATE } from "@/lib/csv";
import { apiVendor } from "@/lib/session";

export const GET = route(async () => {
  await apiVendor();
  return new Response(CSV_TEMPLATE, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="inventory-template.csv"',
    },
  });
});
