import { describe, expect, it } from "vitest";
import { cleanTerm, hackIdFragment } from "@/lib/search";
import { featuredSchema, profilePatchSchema, projectPatchSchema } from "@/lib/schemas";

describe("directory search", () => {
  it("recognises HackIDs and fragments", () => {
    expect(hackIdFragment("HC-2026-000123")).toBe("HC-2026-000123");
    expect(hackIdFragment("hc-2026-0001")).toBe("HC-2026-0001");
    expect(hackIdFragment("hc-")).toBe("HC-");
    expect(hackIdFragment("2026-12")).toBe("HC-2026-12");
  });
  it("does not treat ordinary names as HackIDs", () => {
    for (const s of ["heidi", "hc", "hcdev", "2026", "hack club", "hc-abc"]) expect(hackIdFragment(s)).toBeNull();
  });
  it("strips PostgREST/ilike metacharacters", () => {
    expect(cleanTerm("a,b)(%_*\\c")).toBe("a b c");
    expect(cleanTerm("x".repeat(200))).toHaveLength(60);
  });
});

describe("phase 1 schemas", () => {
  it("accepts show_in_directory but stays optional", () => {
    const base = { is_public: true, show_slack: false, show_country: true, show_bio: true, show_skills: true, show_interests: true, show_projects: true, show_avatar: true };
    expect(profilePatchSchema.safeParse({ public: base }).success).toBe(true);
    expect(profilePatchSchema.safeParse({ public: { ...base, show_in_directory: false } }).success).toBe(true);
    expect(profilePatchSchema.safeParse({ public: { ...base, featured_at: "2026-01-01" } }).success).toBe(false);
  });
  it("project patches can't set image_url or ownership", () => {
    expect(projectPatchSchema.safeParse({ title: "New" }).success).toBe(true);
    expect(projectPatchSchema.safeParse({}).success).toBe(false);
    expect(projectPatchSchema.safeParse({ image_url: "https://evil.example/x.png" }).success).toBe(false);
    expect(projectPatchSchema.safeParse({ profile_id: "x" }).success).toBe(false);
    expect(projectPatchSchema.safeParse({ url: "javascript:alert(1)" }).success).toBe(false);
  });
  it("featured toggle is strict", () => {
    expect(featuredSchema.safeParse({ featured: true }).success).toBe(true);
    expect(featuredSchema.safeParse({ featured: true, extra: 1 }).success).toBe(false);
  });
});
