import bcrypt from "bcryptjs";
import { body, route } from "@/lib/api";
import { signIn } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getCurrentUser } from "@/lib/session";
import { accountSchema, shopSchema } from "@/lib/validation";
import { z } from "zod";

/** Opens a shop, either for the signed-in buyer or together with a new account. */
export const POST = route(async (req) => {
  const raw = await body(req, z.record(z.string(), z.unknown()));
  const { shopName, ...shop } = shopSchema.parse(raw);
  const data = { ...shop, name: shopName, status: env.vendorAutoApprove ? "ACTIVE" : "PENDING_APPROVAL" } as const;
  const user = await getCurrentUser();

  if (user) {
    if (user.shop) throw new AppError("You already have a shop", 409);
    if (user.role === "ADMIN") throw new AppError("Admin accounts cannot open shops", 403);
    await prisma.user.update({ where: { id: user.id }, data: { role: "VENDOR", shop: { create: data } } });
    return;
  }

  const account = accountSchema.parse(raw);
  await prisma.user.create({
    data: {
      name: account.name,
      email: account.email,
      passwordHash: await bcrypt.hash(account.password, 10),
      role: "VENDOR",
      shop: { create: data },
    },
  });
  await signIn("credentials", { email: account.email, password: account.password, redirect: false });
});
