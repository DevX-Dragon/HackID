import { ApiError } from "./api";
import { db } from "./db";

export type BadgeKind = "manual" | "verified";

export interface BadgeDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  kind: BadgeKind;
  auto_rule: string | null;
  auto_config: Record<string, unknown>;
  active: boolean;
}

export interface MemberBadge {
  id: string;
  source: BadgeKind;
  issued_at: string;
  note: string | null;
  revoked_at: string | null;
  revoke_reason: string | null;
  badge: Pick<BadgeDefinition, "slug" | "name" | "description" | "icon" | "color" | "active">;
}

const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** auto_config for the early_member rule: {"max_sequence": N}. Returns null if it isn't a sane integer. */
export function parseEarlyLimit(config: unknown): number | null {
  const n = (config as { max_sequence?: unknown } | null)?.max_sequence;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 100_000 ? n : null;
}

async function usernameOf(profileId: string) {
  const { data } = await db().from("profiles").select("username").eq("id", profileId).maybeSingle();
  return (data?.username as string | undefined) ?? null;
}

/** A member's badges (with definition). Public views must pass includeRevoked=false. */
export async function getMemberBadges(profileId: string, includeRevoked = false): Promise<MemberBadge[]> {
  let q = db()
    .from("member_badges")
    .select("id, source, issued_at, note, revoked_at, revoke_reason, badge_definitions(slug, name, description, icon, color, active)")
    .eq("profile_id", profileId)
    .order("issued_at", { ascending: false });
  if (!includeRevoked) q = q.is("revoked_at", null);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? [])
    .map((r: any) => ({ ...r, badge: one(r.badge_definitions) }))
    .filter((r: any) => r.badge && (includeRevoked || r.badge.active))
    .map(({ badge_definitions: _drop, ...r }: any) => r as MemberBadge);
}

export async function getBadgeHistory(profileId: string) {
  const { data, error } = await db()
    .from("badge_events")
    .select("id, action, source, actor_username, note, created_at, badge_definitions(name)")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []).map((e: any) => ({ id: e.id, action: e.action, source: e.source, actor: e.actor_username, note: e.note, at: e.created_at, badge: one<any>(e.badge_definitions)?.name ?? "" }));
}

/** auto_config for the event_attendance rule: {"min_events": N}. */
export function parseMinEvents(config: unknown): number | null {
  const n = (config as { min_events?: unknown } | null)?.min_events;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 100 ? n : null;
}

/** Members with at least `min` real check-ins who haven't been revoked. */
async function attendeeIds(min: number, only?: string): Promise<string[]> {
  let ids: string[] = [];
  if (only) {
    const { count } = await db().from("event_attendance").select("id", { count: "exact", head: true }).eq("profile_id", only);
    ids = (count ?? 0) >= min ? [only] : [];
  } else {
    const counts = new Map<string, number>();
    for (let from = 0; ; from += 1000) {
      const { data } = await db().from("event_attendance").select("profile_id").order("id").range(from, from + 999);
      for (const r of data ?? []) counts.set(r.profile_id as string, (counts.get(r.profile_id as string) ?? 0) + 1);
      if (!data || data.length < 1000) break;
    }
    ids = [...counts].filter(([, c]) => c >= min).map(([id]) => id);
  }
  const blocked = new Set<string>();
  for (const part of chunk(ids, 150)) {
    const { data } = await db().from("verification_records").select("profile_id").eq("verification_status", "revoked").in("profile_id", part);
    for (const r of data ?? []) blocked.add(r.profile_id as string);
  }
  return ids.filter((id) => !blocked.has(id));
}

/** Member ids that satisfy the early_member rule: among the first N members to join AND provider-verified. */
async function earlyMemberIds(limitN: number, only?: string): Promise<string[]> {
  const { data: first } = await db().from("memberships").select("profile_id").order("member_since", { ascending: true }).order("hackid", { ascending: true }).limit(limitN);
  let ids = (first ?? []).map((r: any) => r.profile_id as string);
  if (only) ids = ids.filter((id) => id === only);
  const verified: string[] = [];
  for (const part of chunk(ids, 150)) {
    const { data } = await db().from("verification_records").select("profile_id").eq("verification_status", "verified").in("profile_id", part);
    verified.push(...(data ?? []).map((r: any) => r.profile_id as string));
  }
  return verified;
}

/**
 * Award every active "verified" badge whose rule the member satisfies, based only on data HackID holds.
 * Idempotent; never re-awards a revoked badge (the row is kept). Pass profileId to check one member (login),
 * or nothing to sweep everyone (admin action). Returns how many new awards were made.
 */
export async function awardVerifiedBadges(opts: { profileId?: string } = {}): Promise<number> {
  const { data: defs, error } = await db().from("badge_definitions").select("id, auto_rule, auto_config").eq("kind", "verified").eq("active", true);
  if (error) throw new Error(error.message);
  let awarded = 0;
  for (const d of defs ?? []) {
    let ids: string[] = [];
    if (d.auto_rule === "early_member") {
      const n = parseEarlyLimit(d.auto_config);
      if (n) ids = await earlyMemberIds(n, opts.profileId);
    } else if (d.auto_rule === "event_attendance") {
      const n = parseMinEvents(d.auto_config);
      if (n) ids = await attendeeIds(n, opts.profileId);
    }
    for (const part of chunk(ids, 100)) {
      const { data: inserted, error: e } = await db()
        .from("member_badges")
        .upsert(part.map((profile_id) => ({ profile_id, badge_id: d.id, source: "verified" })), { onConflict: "profile_id,badge_id", ignoreDuplicates: true })
        .select("profile_id");
      if (e) throw new Error(e.message);
      if (inserted?.length) {
        await db().from("badge_events").insert(inserted.map((r: any) => ({ profile_id: r.profile_id, badge_id: d.id, action: "issued", source: "verified" })));
        awarded += inserted.length;
      }
    }
  }
  return awarded;
}

/** Admin: manually award a (manual-kind) badge. Verified-kind badges can only come from awardVerifiedBadges. */
export async function issueManualBadge(actorId: string, profileId: string, badgeId: string, note: string | null) {
  const [{ data: def }, { data: target }] = await Promise.all([
    db().from("badge_definitions").select("id, slug, kind, active").eq("id", badgeId).maybeSingle(),
    db().from("profiles").select("id").eq("id", profileId).maybeSingle()
  ]);
  if (!def || !target) throw new ApiError(404, "Badge or member not found");
  if (!def.active) throw new ApiError(409, "This badge is no longer being awarded");
  if (def.kind !== "manual") throw new ApiError(409, "This badge is only awarded automatically from verified data");

  const { data: existing } = await db().from("member_badges").select("id, revoked_at").eq("profile_id", profileId).eq("badge_id", badgeId).maybeSingle();
  let action: "issued" | "reissued" = "issued";
  if (existing) {
    if (!existing.revoked_at) throw new ApiError(409, "This member already has that badge");
    const { error } = await db()
      .from("member_badges")
      .update({ revoked_at: null, revoked_by: null, revoke_reason: null, issued_by: actorId, issued_at: new Date().toISOString(), note, source: "manual" })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
    action = "reissued";
  } else {
    const { error } = await db().from("member_badges").insert({ profile_id: profileId, badge_id: badgeId, source: "manual", issued_by: actorId, note });
    if (error) throw new Error(error.message);
  }
  await db().from("badge_events").insert({ profile_id: profileId, badge_id: badgeId, action, source: "manual", actor_id: actorId, actor_username: await usernameOf(actorId), note });
  return { slug: def.slug as string, action };
}

/** Admin: revoke or restore an award (works for both manual and verified badges). */
export async function setAwardRevoked(actorId: string, awardId: string, revoke: boolean, reason: string | null) {
  const { data: award } = await db().from("member_badges").select("id, profile_id, badge_id, source, revoked_at, badge_definitions(slug)").eq("id", awardId).maybeSingle();
  if (!award) throw new ApiError(404, "Award not found");
  if (revoke && award.revoked_at) throw new ApiError(409, "Already revoked");
  if (!revoke && !award.revoked_at) throw new ApiError(409, "Not revoked");
  const { error } = await db()
    .from("member_badges")
    .update(revoke ? { revoked_at: new Date().toISOString(), revoked_by: actorId, revoke_reason: reason } : { revoked_at: null, revoked_by: null, revoke_reason: null })
    .eq("id", awardId);
  if (error) throw new Error(error.message);
  await db().from("badge_events").insert({ profile_id: award.profile_id, badge_id: award.badge_id, action: revoke ? "revoked" : "restored", source: award.source, actor_id: actorId, actor_username: await usernameOf(actorId), note: reason });
  return { profileId: award.profile_id as string, slug: one<any>(award.badge_definitions)?.slug as string };
}
