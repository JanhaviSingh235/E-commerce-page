import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError, type ZodType } from "zod";
import { AppError } from "./errors";
import { env } from "./env";

/**
 * Cookie-authenticated mutations must come from our own pages. SameSite=Lax already
 * blocks most cross-site requests; this also covers same-site subdomains.
 */
function assertSameOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser client: it has no ambient cookies to abuse
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin !== env.appUrl && new URL(origin).host !== host) throw new AppError("Cross-origin request blocked", 403);
}

export function route<C = unknown>(handler: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C) => {
    try {
      assertSameOrigin(req);
      const result = await handler(req, ctx);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

function errorResponse(error: unknown) {
  const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });
  if (error instanceof AppError) return fail(error.message, error.status);
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    return fail(`${issue.path.join(".") || "input"}: ${issue.message}`, 400);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return fail("That value is already in use (duplicate email or SKU)", 409);
  }
  console.error(error);
  return fail("Something went wrong", 500);
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => {
    throw new AppError("Invalid JSON body");
  });
  return schema.parse(json);
}

export type IdContext = { params: Promise<{ id: string }> };
