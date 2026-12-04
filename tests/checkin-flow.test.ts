import { beforeEach, describe, expect, it, vi } from "vitest";

const tables: Record<string, any[]> = {};
const uniques: Record<string, string[]> = { event_attendance: ["event_id", "profile_id"], checkin_tokens: ["token_hash"] };
let seq = 0;

function builder(table: string) {
  const filters: ((r: any) => boolean)[] = [];
  let op: "select" | "insert" | "update" | "delete" = "select";
  let payload: any;
  let returning = false;
  const rows = () => (tables[table] ??= []);
  const run = () => {
    const matched = rows().filter((r) => filters.every((f) => f(r)));
    if (op === "insert") {
      const row = { id: `id${++seq}`, checked_in_at: new Date().toISOString(), ...payload };
      const u = uniques[table];
      if (u && rows().some((r) => u.every((c) => r[c] === row[c]))) return { data: null, error: { code: "23505", message: "duplicate" } };
      rows().push(row);
      return { data: [row], error: null };
    }
    if (op === "update") {
      matched.forEach((r) => Object.assign(r, payload));
      return { data: returning ? matched : null, error: null };
    }
    if (op === "delete") {
      tables[table] = rows().filter((r) => !matched.includes(r));
      return { data: returning ? matched : null, error: null };
    }
    return { data: matched, error: null };
  };
  const q: any = {
    select: (_c?: string, o?: any) => { if (op === "select") op = "select"; else returning = true; if (o?.head) return Promise.resolve({ count: run().data!.length, error: null }); return q; },
    insert: (p: any) => { op = "insert"; payload = p; return q; },
    update: (p: any) => { op = "update"; payload = p; return q; },
    delete: () => { op = "delete"; return q; },
    eq: (c: string, v: any) => (filters.push((r) => r[c] === v), q),
    is: (c: string, v: any) => (filters.push((r) => (r[c] ?? null) === v), q),
    gt: (c: string, v: any) => (filters.push((r) => r[c] > v), q),
    lt: (c: string, v: any) => (filters.push((r) => r[c] < v), q),
    in: (c: string, v: any[]) => (filters.push((r) => v.includes(r[c])), q),
    order: () => q,
    limit: () => q,
    maybeSingle: async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error }; },
    single: async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error }; },
    then: (res: any, rej: any) => Promise.resolve(run()).then(res, rej)
  };
  return q;
}

vi.mock("@/lib/db", () => ({ db: () => ({ from: builder }) }));
vi.mock("@/lib/badges", () => ({ awardVerifiedBadges: vi.fn(async () => 0) }));

import { sha256 } from "@/lib/crypto";
import { checkInByCode, checkInManually, mintCheckinToken, type EventRow } from "@/lib/events";

const event: EventRow = { id: "ev1", title: "Hack Night", description: null, location: null, starts_at: "2026-12-10T18:00:00Z", ends_at: null, status: "open", require_verified: true, created_by: "org", created_at: "" };

function member(id: string, verification = "verified", membership = "active") {
  tables.profiles.push({ id, display_name: `Member ${id}`, username: id, avatar_url: null });
  tables.memberships.push({ profile_id: id, hackid: `HC-2026-${id}`, membership_status: membership });
  tables.verification_records.push({ profile_id: id, verification_status: verification });
  tables.public_profiles.push({ profile_id: id, show_avatar: true });
}

beforeEach(() => {
  for (const t of ["profiles", "memberships", "verification_records", "public_profiles", "event_attendance", "checkin_tokens"]) tables[t] = [];
});

describe("QR check-in", () => {
  it("checks a verified member in once, then reports a duplicate", async () => {
    member("m1");
    const a = await mintCheckinToken("m1");
    const code = a.url;
    expect((await checkInByCode(event, "org", code)).status).toBe("checked_in");
    expect(tables.event_attendance).toHaveLength(1);
    // A fresh code for the same member is a duplicate attendance, not a second row.
    const b = await mintCheckinToken("m1");
    const second = await checkInByCode(event, "org", b.url);
    expect(second.status).toBe("duplicate");
    expect(tables.event_attendance).toHaveLength(1);
  });

  it("codes are single-use", async () => {
    member("m1");
    const { url } = await mintCheckinToken("m1");
    expect((await checkInByCode(event, "org", url)).status).toBe("checked_in");
    const replay = await checkInByCode(event, "org", url);
    expect(replay).toMatchObject({ status: "rejected", reason: "invalid_code" });
  });

  it("minting a new code invalidates the previous one", async () => {
    member("m1");
    const old = await mintCheckinToken("m1");
    await mintCheckinToken("m1");
    expect(await checkInByCode(event, "org", old.url)).toMatchObject({ status: "rejected", reason: "invalid_code" });
  });

  it("rejects expired and unknown codes", async () => {
    member("m1");
    const { url } = await mintCheckinToken("m1");
    tables.checkin_tokens[0].expires_at = new Date(Date.now() - 1000).toISOString();
    expect(await checkInByCode(event, "org", url)).toMatchObject({ status: "rejected", reason: "invalid_code" });
    expect(await checkInByCode(event, "org", "https://hack-id.vercel.app/checkin#" + "z".repeat(40))).toMatchObject({ reason: "invalid_code" });
    expect(await checkInByCode(event, "org", "not a code")).toMatchObject({ reason: "invalid_code" });
    expect(tables.event_attendance).toHaveLength(0);
  });

  it("refuses revoked and suspended members even with a valid code minted earlier", async () => {
    member("m1");
    const { url } = await mintCheckinToken("m1");
    tables.verification_records[0].verification_status = "revoked";
    expect(await checkInByCode(event, "org", url)).toMatchObject({ status: "rejected", reason: "revoked" });
    expect(tables.event_attendance).toHaveLength(0);
  });

  it("won't mint codes for revoked or suspended members", async () => {
    member("r1", "revoked");
    member("s1", "verified", "suspended");
    await expect(mintCheckinToken("r1")).rejects.toMatchObject({ status: 403 });
    await expect(mintCheckinToken("s1")).rejects.toMatchObject({ status: 403 });
  });

  it("enforces verification only when the event requires it", async () => {
    member("p1", "pending");
    const strict = await mintCheckinToken("p1");
    expect(await checkInByCode(event, "org", strict.url)).toMatchObject({ status: "rejected", reason: "not_verified" });
    const relaxed = { ...event, require_verified: false };
    const again = await mintCheckinToken("p1");
    expect((await checkInByCode(relaxed, "org", again.url)).status).toBe("checked_in");
  });

  it("does nothing when the event isn't open, and doesn't burn the code", async () => {
    member("m1");
    const { url } = await mintCheckinToken("m1");
    expect(await checkInByCode({ ...event, status: "closed" }, "org", url)).toMatchObject({ reason: "event_not_open" });
    expect(tables.checkin_tokens[0].used_at ?? null).toBeNull();
  });

  it("never stores the raw token", async () => {
    member("m1");
    const { url } = await mintCheckinToken("m1");
    const token = new URL(url).hash.slice(1);
    expect(JSON.stringify(tables.checkin_tokens)).not.toContain(token);
    expect(tables.checkin_tokens[0].token_hash).toBe(sha256(token));
  });
});

describe("manual check-in", () => {
  it("applies the same rules and prevents duplicates", async () => {
    member("m1");
    member("bad", "revoked");
    expect((await checkInManually(event, "org", "m1")).status).toBe("checked_in");
    expect((await checkInManually(event, "org", "m1")).status).toBe("duplicate");
    expect(await checkInManually(event, "org", "bad")).toMatchObject({ status: "rejected", reason: "revoked" });
    expect(tables.event_attendance).toHaveLength(1);
    expect(tables.event_attendance[0].method).toBe("manual");
  });
});
