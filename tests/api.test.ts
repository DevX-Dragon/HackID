import { describe, expect, it } from "vitest";
import { ApiError, assertSameOrigin, errorResponse } from "@/lib/api";
import { profilePatchSchema } from "@/lib/schemas";

const req = (method: string, origin?: string) =>
  new Request("http://localhost:3000/api/me/profile", { method, headers: origin ? { origin } : {} });

describe("CSRF origin check", () => {
  it("allows safe methods without an origin", () => {
    expect(() => assertSameOrigin(req("GET"))).not.toThrow();
  });
  it("allows same-origin mutations", () => {
    expect(() => assertSameOrigin(req("POST", "http://localhost:3000"))).not.toThrow();
  });
  it("blocks cross-origin and origin-less mutations", () => {
    expect(() => assertSameOrigin(req("POST", "https://evil.example"))).toThrow(ApiError);
    expect(() => assertSameOrigin(req("PATCH"))).toThrow(ApiError);
  });
});

describe("error responses", () => {
  it("maps validation errors to 400 without leaking internals", async () => {
    const parsed = profilePatchSchema.safeParse({ username: "x" });
    if (parsed.success) throw new Error("expected failure");
    const res = errorResponse(parsed.error);
    expect(res.status).toBe(400);
    expect(JSON.stringify(await res.json())).not.toContain("stack");
  });
  it("hides unexpected errors behind a generic 500", async () => {
    const res = errorResponse(new Error("db password is hunter2"));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("hunter2");
  });
});
