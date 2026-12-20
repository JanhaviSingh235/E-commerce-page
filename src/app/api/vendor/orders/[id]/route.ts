import { z } from "zod";
import { body, route, type IdContext } from "@/lib/api";
import { advanceVendorOrder } from "@/lib/orders";
import { apiVendor } from "@/lib/session";

// Allowed while suspended too, so that buyers who already paid still get their goods.
export const PATCH = route<IdContext>(async (req, { params }) => {
  const { shop } = await apiVendor();
  const { status } = await body(req, z.object({ status: z.enum(["PACKED", "SHIPPED"]) }));
  await advanceVendorOrder(shop.id, (await params).id, status);
});
