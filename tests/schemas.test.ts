import { describe, expect, it } from "vitest";
import { cardPatchSchema, profilePatchSchema, usernameSchema } from "@/lib/schemas";
import { slugifyUsername } from "@/lib/members";
import { toDisplayStatus } from "@/lib/verification";

describe("validation", () => {
  it("normalizes and validates usernames", () => {
    expect(usernameSchema.parse("  Heidi_H ")).toBe("heidi_h");
    expect(usernameSchema.safeParse("a").success).toBe(false);
    expect(usernameSchema.safeParse("has space").success).toBe(false);
    expect(usernameSchema.safeParse("../etc").success).toBe(false);
  });

  it("rejects attempts to set provider-controlled fields on the profile", () => {
    for (const field of ["hackclub_identity_id", "slack_id", "hackid", "verification_status", "email"]) {
      expect(profilePatchSchema.safeParse({ [field]: "x" }).success).toBe(false);
    }
  });

  it("rejects javascript: URLs in social links", () => {
    expect(profilePatchSchema.safeParse({ social_links: { website: "javascript:alert(1)" } }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ social_links: { website: "https://example.com" } }).success).toBe(true);
  });

  it("only accepts known card templates and hex accents", () => {
    expect(cardPatchSchema.safeParse({ template: "creative", accent_color: "#a633d6" }).success).toBe(true);
    expect(cardPatchSchema.safeParse({ template: "evil" }).success).toBe(false);
    expect(cardPatchSchema.safeParse({ accent_color: "red; background:url(x)" }).success).toBe(false);
    expect(cardPatchSchema.safeParse({ verification: "verified" }).success).toBe(false);
  });

  it("slugifies display names into valid usernames", () => {
    expect(usernameSchema.safeParse(slugifyUsername("Zoë Müller")).success).toBe(true);
    expect(usernameSchema.safeParse(slugifyUsername("A")).success).toBe(true);
    expect(usernameSchema.safeParse(slugifyUsername("***")).success).toBe(true);
  });
});

describe("verification mapping", () => {
  it("only maps verified to verified", () => {
    expect(toDisplayStatus("verified")).toBe("verified");
    expect(toDisplayStatus("pending")).toBe("pending");
    expect(toDisplayStatus("needs_submission")).toBe("not_verified");
    expect(toDisplayStatus("ineligible")).toBe("not_verified");
  });
});
