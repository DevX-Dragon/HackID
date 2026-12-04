import { describe, expect, it } from "vitest";
import { awardActionSchema, issueBadgeSchema, profilePatchSchema } from "@/lib/schemas";
import { chunk, parseEarlyLimit } from "@/lib/badges";

describe("badge rules", () => {
  it("only accepts a sane early-member limit", () => {
    expect(parseEarlyLimit({ max_sequence: 250 })).toBe(250);
    for (const bad of [{}, null, { max_sequence: "250" }, { max_sequence: 0 }, { max_sequence: 1.5 }, { max_sequence: 10 ** 7 }]) expect(parseEarlyLimit(bad)).toBeNull();
  });
  it("chunks lists for PostgREST in() filters", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
  });
});

describe("badge schemas", () => {
  const uuid = "123e4567-e89b-42d3-a456-426614174000";
  it("validates issue and revoke bodies strictly", () => {
    expect(issueBadgeSchema.safeParse({ badge_id: uuid, note: "Ran the 2026 workshop" }).success).toBe(true);
    expect(issueBadgeSchema.safeParse({ badge_id: "x" }).success).toBe(false);
    expect(issueBadgeSchema.safeParse({ badge_id: uuid, source: "verified" }).success).toBe(false);
    expect(issueBadgeSchema.safeParse({ badge_id: uuid, note: "x".repeat(201) }).success).toBe(false);
    expect(awardActionSchema.safeParse({ action: "revoke", reason: "Mistake" }).success).toBe(true);
    expect(awardActionSchema.safeParse({ action: "delete" }).success).toBe(false);
  });
  it("lets members toggle badge visibility but nothing else about badges", () => {
    const base = { is_public: true, show_slack: false, show_country: true, show_bio: true, show_skills: true, show_interests: true, show_projects: true, show_avatar: true };
    expect(profilePatchSchema.safeParse({ public: { ...base, show_badges: false } }).success).toBe(true);
    expect(profilePatchSchema.safeParse({ badges: ["mentor"] }).success).toBe(false);
  });
});
