import { route } from "@/lib/api";
import { signOut } from "@/lib/auth";

export const POST = route(async () => {
  await signOut({ redirect: false });
});
