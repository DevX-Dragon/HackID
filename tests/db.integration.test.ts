import { afterAll, describe, expect, it } from "vitest";

const enabled = !!(process.env.TEST_SUPABASE_URL && process.env.TEST_SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!enabled)("database integration (set TEST_SUPABASE_URL and TEST_SUPABASE_SERVICE_ROLE_KEY)", () => {
  const created: string[] = [];

  async function load() {
    process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.TEST_SUPABASE_URL;
    process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.TEST_SUPABASE_SERVICE_ROLE_KEY;
    const members = await import("@/lib/members");
    const { db } = await import("@/lib/db");
    return { members, db };
  }

  const identity = (n: string, slack: string | null = `UTEST${n}`) => ({
    id: `ident!test${n}${Date.now()}`,
    firstName: "Test",
    lastName: n,
    email: `test${n}@example.com`,
    slackId: slack,
    verificationStatus: "needs_submission" as const,
    scopes: []
  });

  afterAll(async () => {
    if (!created.length) return;
    const { db } = await load();
    await db().from("profiles").delete().in("id", created);
  });

  it("creates one account per Hack Club identity and never duplicates on re-login", async () => {
    const { members } = await load();
    const id = identity("A");
    const first = await members.upsertFromIdentity(id);
    const second = await members.upsertFromIdentity(id);
    created.push(first.profileId);
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.profileId).toBe(first.profileId);
  });

  it("issues unique HackIDs under concurrent sign-ups", async () => {
    const { members, db } = await load();
    const results = await Promise.all(Array.from({ length: 12 }, (_, i) => members.upsertFromIdentity(identity(`C${i}`))));
    created.push(...results.map((r) => r.profileId));
    const { data } = await db().from("memberships").select("hackid").in("profile_id", results.map((r) => r.profileId));
    const ids = (data ?? []).map((m: any) => m.hackid);
    expect(new Set(ids).size).toBe(12);
    expect(ids.every((h: string) => /^HC-\d{4}-\d{6}$/.test(h))).toBe(true);
  });

  it("refuses to attach a Slack ID that belongs to another account", async () => {
    const { members } = await load();
    const owner = await members.upsertFromIdentity(identity("S1", "UTESTSHARED"));
    const other = await members.upsertFromIdentity(identity("S2", "UTESTSHARED"));
    created.push(owner.profileId, other.profileId);
    expect(other.slackConflict).toBe(true);
  });

  it("keeps the HackID stable when the username changes", async () => {
    const { members, db } = await load();
    const r = await members.upsertFromIdentity(identity("U"));
    created.push(r.profileId);
    const before = (await db().from("memberships").select("hackid").eq("profile_id", r.profileId).single()).data!.hackid;
    await members.updateProfile(r.profileId, { username: `renamed-${Date.now().toString(36)}` });
    const after = (await db().from("memberships").select("hackid").eq("profile_id", r.profileId).single()).data!.hackid;
    expect(after).toBe(before);
  });
});
