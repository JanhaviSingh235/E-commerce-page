import { AuthError } from "next-auth";
import { body, route } from "@/lib/api";
import { signIn } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { credentialsSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const { email, password } = await body(req, credentialsSchema);
  try {
    await signIn("credentials", { email, password, redirect: false });
  } catch (error) {
    if (error instanceof AuthError) throw new AppError("Wrong email or password", 401);
    throw error;
  }
});
