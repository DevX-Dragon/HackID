import { NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { appUrl, ConfigError, isConfigured } from "./env";
import { allow, clientIp } from "./ratelimit";
import { getSession } from "./session";
import type { SessionUser } from "@/types";

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function errorResponse(e: unknown) {
  if (e instanceof ApiError) return json({ error: e.message, code: e.code }, e.status);
  if (e instanceof ZodError) {
    return json({ error: "Invalid input", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, 400);
  }
  if (e instanceof ConfigError) return json({ error: "Server is not configured", code: "not_configured" }, 503);
  console.error(e);
  return json({ error: "Something went wrong" }, 500);
}

export function assertSameOrigin(req: Request) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;
  const origin = req.headers.get("origin");
  const expected = new URL(appUrl()).origin;
  const requestOrigin = new URL(req.url).origin;
  if (!origin || (origin !== expected && origin !== requestOrigin)) {
    throw new ApiError(403, "Cross-origin request blocked", "csrf");
  }
}

export async function requireSession(): Promise<SessionUser & { sessionId: string }> {
  if (!isConfigured()) throw new ApiError(503, "Server is not configured", "not_configured");
  const s = await getSession();
  if (!s) throw new ApiError(401, "Sign in required", "unauthenticated");
  return s;
}

export async function requireAdmin() {
  const s = await requireSession();
  if (!s.isAdmin) throw new ApiError(404, "Not found");
  return s;
}

export async function requireFullAdmin() {
  const s = await requireAdmin();
  if (s.adminRole !== "admin") throw new ApiError(403, "Only admins can do this");
  return s;
}

export async function limit(req: Request, name: string, windowSeconds: number, max: number, extra?: string) {
  const ok = await allow(`${name}:${extra ?? clientIp(req)}`, windowSeconds, max);
  if (!ok) throw new ApiError(429, "Too many requests, try again shortly", "rate_limited");
}

export async function parseBody<T extends ZodTypeAny>(req: Request, schema: T): Promise<z.infer<T>> {
  const body = await req.json().catch(() => {
    throw new ApiError(400, "Body must be valid JSON");
  });
  return schema.parse(body);
}

export function route(handler: (req: Request, ctx: any) => Promise<Response>) {
  return async (req: Request, ctx: any) => {
    try {
      assertSameOrigin(req);
      return await handler(req, ctx);
    } catch (e) {
      return errorResponse(e);
    }
  };
}
