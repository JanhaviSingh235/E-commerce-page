import bcrypt from "bcryptjs";
import { body, route } from "@/lib/api";
import { signIn } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { accountSchema } from "@/lib/validation";

/** Buyer sign-up. The role is fixed here and never read from the request. */
export const POST = route(async (req) => {
  const { name, email, password } = await body(req, accountSchema);
  await prisma.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 10) } });
  await signIn("credentials", { email, password, redirect: false });
});
