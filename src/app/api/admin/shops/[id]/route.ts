import { z } from "zod";
import { body, route, type IdContext } from "@/lib/api";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiUser } from "@/lib/session";

export const PATCH = route<IdContext>(async (req, { params }) => {
  await apiUser("ADMIN");
  const { status } = await body(req, z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) }));
  const updated = await prisma.shop.updateMany({ where: { id: (await params).id }, data: { status } });
  if (updated.count === 0) throw new AppError("Shop not found", 404);
});
