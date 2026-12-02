import { describe, expect, it } from "vitest";
import { decrypt, encrypt, pkcePair, randomToken, safeEqual, sha256, sign } from "@/lib/crypto";
import { createHash } from "node:crypto";

describe("crypto", () => {
  it("round-trips encrypted values and uses a fresh IV each time", () => {
    const a = encrypt("refresh-token");
    const b = encrypt("refresh-token");
    expect(a).not.toBe(b);
    expect(decrypt(a)).toBe("refresh-token");
  });

  it("rejects tampered ciphertext", () => {
    const parts = encrypt("secret").split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decrypt(parts.join("."))).toThrow();
  });

  it("generates unique high-entropy tokens", () => {
    const tokens = new Set(Array.from({ length: 200 }, () => randomToken(32)));
    expect(tokens.size).toBe(200);
    expect(randomToken(32).length).toBeGreaterThanOrEqual(43);
  });

  it("produces a valid S256 PKCE pair", () => {
    const { verifier, challenge } = pkcePair();
    expect(challenge).toBe(createHash("sha256").update(verifier).digest("base64url"));
  });

  it("signs deterministically and compares in constant time", () => {
    expect(sign("x")).toBe(sign("x"));
    expect(safeEqual(sign("x"), sign("x"))).toBe(true);
    expect(safeEqual(sign("x"), sign("y"))).toBe(false);
    expect(sha256("a")).toHaveLength(64);
  });
});
