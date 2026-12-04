import { ApiError, requireSession } from "./api";
import { awardVerifiedBadges } from "./badges";
import { randomToken, sha256 } from "./crypto";
import { db } from "./db";
import { appUrl } from "./env";
import { cleanTerm, hackIdFragment } from "./search";
import type { SessionUser } from "@/types";

export const CHECKIN_TTL_SECONDS = 90;
const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;

export interface EventRow {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string | null;
  status: "draft" | "open" | "closed";
  require_verified: boolean;
  created_by: string | null;
  created_at: string;
}

const EVENT_COLUMNS = "id, title, description, location, starts_at, ends_at, status, require_verified, created_by, created_at";
const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);

/* ───────── authorization ───────── */

export async function canOrganize(s: SessionUser): Promise<boolean> {
  if (s.adminRole === "admin") return true;
  const { data } = await db().from("event_organizers").select("profile_id").eq("profile_id", s.profileId).maybeSingle();
  return !!data;
}

/** Signed-in organizer or full admin. Anyone else gets a 404 so the feature isn't discoverable. */
export async function requireOrganizer() {
  const s = await requireSession();
  if (!(await canOrganize(s))) throw new ApiError(404, "Not found");
  return s;
}

/** Load an event the caller may manage: admins any event, organizers only events they created. */
export async function loadManagedEvent(s: SessionUser, eventId: string): Promise<EventRow> {
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) throw new ApiError(404, "Event not found");
  const { data } = await db().from("events").select(EVENT_COLUMNS).eq("id", eventId).maybeSingle();
  if (!data || (s.adminRole !== "admin" && data.created_by !== s.profileId)) throw new ApiError(404, "Event not found");
  return data as EventRow;
}

export async function requireManagedEvent(eventId: string) {
  const s = await requireOrganizer();
  return { s, event: await loadManagedEvent(s, eventId) };
}

export async function listManagedEvents(s: SessionUser): Promise<EventRow[]> {
  let q = db().from("events").select(EVENT_COLUMNS).order("starts_at", { ascending: false }).limit(100);
  if (s.adminRole !== "admin") q = q.eq("created_by", s.profileId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as EventRow[];
}

/* ───────── member check-in codes ───────── */

/**
 * Mint a fresh single-use code for the signed-in member and invalidate any earlier unused ones.
 * The QR holds a URL with the token in the #fragment, so it never reaches server logs and a phone's
 * normal camera just opens a harmless explainer page.
 */
export async function mintCheckinToken(profileId: string) {
  const { data: m } = await db().from("memberships").select("membership_status").eq("profile_id", profileId).maybeSingle();
  const { data: rec } = await db().from("verification_records").select("verification_status").eq("profile_id", profileId).maybeSingle();
  if (!m || m.membership_status === "suspended" || rec?.verification_status === "revoked") {
    throw new ApiError(403, "Your HackID can't be used to check in right now", "revoked");
  }
  await db().from("checkin_tokens").delete().eq("profile_id", profileId).is("used_at", null);
  await db().from("checkin_tokens").delete().lt("expires_at", new Date(Date.now() - 3600_000).toISOString());
  const token = randomToken(24);
  const expiresAt = new Date(Date.now() + CHECKIN_TTL_SECONDS * 1000);
  const { error } = await db().from("checkin_tokens").insert({ profile_id: profileId, token_hash: sha256(token), expires_at: expiresAt.toISOString() });
  if (error) throw new Error(error.message);
  return { token, url: `${appUrl()}/checkin#${token}`, expiresAt: expiresAt.toISOString() };
}

/** Accepts the scanned QR text (URL with #token, or a bare token). Returns null if it isn't one of ours. */
export function extractToken(scanned: string): string | null {
  const raw = scanned.trim();
  let candidate = raw;
  try {
    candidate = new URL(raw).hash.replace(/^#/, "");
  } catch {
    /* not a URL: treat as bare token */
  }
  return TOKEN_RE.test(candidate) ? candidate : null;
}

/* ───────── check-in ───────── */

export interface CheckInResult {
  status: "checked_in" | "duplicate" | "rejected";
  reason?: "invalid_code" | "revoked" | "not_verified" | "event_not_open" | "not_found";
  message: string;
  member?: { display_name: string; username: string; hackid: string; avatar_url: string | null };
  checked_in_at?: string;
}

async function memberCard(profileId: string) {
  const [{ data: p }, { data: m }, { data: r }, { data: pub }] = await Promise.all([
    db().from("profiles").select("display_name, username, avatar_url").eq("id", profileId).maybeSingle(),
    db().from("memberships").select("hackid, membership_status").eq("profile_id", profileId).maybeSingle(),
    db().from("verification_records").select("verification_status").eq("profile_id", profileId).maybeSingle(),
    db().from("public_profiles").select("show_avatar").eq("profile_id", profileId).maybeSingle()
  ]);
  if (!p || !m) return null;
  return {
    member: { display_name: p.display_name as string, username: p.username as string, hackid: m.hackid as string, avatar_url: pub?.show_avatar ? ((p.avatar_url as string | null) ?? null) : null },
    suspended: m.membership_status === "suspended",
    verification: (r?.verification_status ?? "not_verified") as string
  };
}

/** Shared by QR and manual check-in so both apply identical rules. */
async function recordAttendance(event: EventRow, profileId: string, actorId: string, method: "qr" | "manual"): Promise<CheckInResult> {
  if (event.status !== "open") return { status: "rejected", reason: "event_not_open", message: "Check-in isn't open for this event" };
  const card = await memberCard(profileId);
  if (!card) return { status: "rejected", reason: "not_found", message: "Member not found" };
  if (card.suspended || card.verification === "revoked") return { status: "rejected", reason: "revoked", message: "This HackID has been revoked", member: card.member };
  if (event.require_verified && card.verification !== "verified") return { status: "rejected", reason: "not_verified", message: "This member isn't verified yet", member: card.member };

  const { data, error } = await db()
    .from("event_attendance")
    .insert({ event_id: event.id, profile_id: profileId, checked_in_by: actorId, method })
    .select("checked_in_at")
    .single();
  if (error) {
    if (error.code === "23505") {
      const { data: prior } = await db().from("event_attendance").select("checked_in_at").eq("event_id", event.id).eq("profile_id", profileId).maybeSingle();
      return { status: "duplicate", message: "Already checked in", member: card.member, checked_in_at: prior?.checked_in_at };
    }
    throw new Error(error.message);
  }
  try {
    await awardVerifiedBadges({ profileId });
  } catch (e) {
    console.error("event badge award failed", e);
  }
  return { status: "checked_in", message: "Checked in", member: card.member, checked_in_at: data.checked_in_at };
}

export async function checkInByCode(event: EventRow, actorId: string, scanned: string): Promise<CheckInResult> {
  if (event.status !== "open") return { status: "rejected", reason: "event_not_open", message: "Check-in isn't open for this event" };
  const token = extractToken(scanned);
  if (!token) return { status: "rejected", reason: "invalid_code", message: "That isn't a HackID check-in code" };
  // Atomic claim: only one concurrent request can flip used_at from null, and only before expiry.
  const now = new Date().toISOString();
  const { data: claimed, error } = await db()
    .from("checkin_tokens")
    .update({ used_at: now })
    .eq("token_hash", sha256(token))
    .is("used_at", null)
    .gt("expires_at", now)
    .select("profile_id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!claimed) return { status: "rejected", reason: "invalid_code", message: "Code expired or already used. Ask the member to refresh their code." };
  return recordAttendance(event, claimed.profile_id as string, actorId, "qr");
}

export function checkInManually(event: EventRow, actorId: string, profileId: string) {
  return recordAttendance(event, profileId, actorId, "manual");
}

/* ───────── attendance, search, stats ───────── */

export async function listAttendance(eventId: string) {
  const { data, error } = await db()
    .from("event_attendance")
    .select("profile_id, checked_in_at, method, checked_in_by")
    .eq("event_id", eventId)
    .order("checked_in_at", { ascending: false });
  if (error) throw new Error(error.message);
  const att = data ?? [];
  const ids = [...new Set(att.flatMap((r: any) => [r.profile_id as string, r.checked_in_by as string | null]).filter(Boolean) as string[])];
  const profiles = new Map<string, { display_name: string; username: string }>();
  const hackids = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 150) {
    const part = ids.slice(i, i + 150);
    const [{ data: ps }, { data: ms }] = await Promise.all([
      db().from("profiles").select("id, display_name, username").in("id", part),
      db().from("memberships").select("profile_id, hackid").in("profile_id", part)
    ]);
    for (const p of ps ?? []) profiles.set(p.id as string, { display_name: p.display_name as string, username: p.username as string });
    for (const m of ms ?? []) hackids.set(m.profile_id as string, m.hackid as string);
  }
  const rows = att.map((r: any) => {
    const p = profiles.get(r.profile_id);
    return {
      profile_id: r.profile_id as string,
      checked_in_at: r.checked_in_at as string,
      method: r.method as "qr" | "manual",
      display_name: p?.display_name ?? "Deleted member",
      username: p?.username ?? "",
      hackid: hackids.get(r.profile_id) ?? "",
      checked_in_by: (r.checked_in_by ? profiles.get(r.checked_in_by)?.username : null) ?? null
    };
  });
  return { rows, stats: attendanceStats(rows) };
}

export function attendanceStats(rows: { method: string; checked_in_at: string }[]) {
  const times = rows.map((r) => r.checked_in_at).sort();
  return {
    total: rows.length,
    qr: rows.filter((r) => r.method === "qr").length,
    manual: rows.filter((r) => r.method === "manual").length,
    first_at: times[0] ?? null,
    last_at: times[times.length - 1] ?? null
  };
}

/** Organizer lookup for manual check-in: only identity basics, never email/Slack, capped at 10 results. */
export async function searchMembers(raw: string) {
  const term = cleanTerm(raw);
  if (term.length < 2) return [];
  const clauses = [`display_name.ilike.%${term}%`, `username.ilike.%${term}%`];
  const frag = hackIdFragment(raw);
  if (frag) {
    const { data: hits } = await db().from("memberships").select("profile_id").ilike("hackid", `%${frag}%`).limit(25);
    const ids = (hits ?? []).map((h: any) => h.profile_id as string);
    if (ids.length) clauses.push(`id.in.(${ids.join(",")})`);
  }
  const { data, error } = await db().from("profiles").select("id, display_name, username, memberships(hackid)").or(clauses.join(",")).order("display_name").limit(10);
  if (error) throw new Error(error.message);
  return (data ?? []).map((p: any) => ({ profile_id: p.id as string, display_name: p.display_name as string, username: p.username as string, hackid: (one<any>(p.memberships)?.hackid ?? "") as string }));
}
