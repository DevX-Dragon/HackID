import { db } from "./db";

export interface FeedProject {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  created_at: string;
  member: { username: string; display_name: string; avatar_url: string | null };
}

export interface FeedBadge {
  id: string;
  issued_at: string;
  source: "manual" | "verified";
  badge: { name: string; icon: string; color: string };
  member: { username: string; display_name: string; avatar_url: string | null };
}

const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);

/**
 * Members whose activity may appear in the community feed: public profile, opted in to the directory,
 * opted in to the specific thing being shown, and not revoked. Everything in the feed goes through this.
 */
async function visibleMembers(ids: string[], flag: "show_projects" | "show_badges") {
  const out = new Map<string, { username: string; display_name: string; avatar_url: string | null }>();
  const unique = [...new Set(ids)];
  if (!unique.length) return out;
  const [{ data: pubs }, { data: revoked }] = await Promise.all([
    db().from("public_profiles").select("profile_id, username, show_avatar").eq("is_public", true).eq("show_in_directory", true).eq(flag, true).in("profile_id", unique),
    db().from("verification_records").select("profile_id").eq("verification_status", "revoked").in("profile_id", unique)
  ]);
  const blocked = new Set((revoked ?? []).map((r: any) => r.profile_id as string));
  const ok = (pubs ?? []).filter((p: any) => !blocked.has(p.profile_id));
  if (!ok.length) return out;
  const { data: profs } = await db().from("profiles").select("id, display_name, avatar_url").in("id", ok.map((p: any) => p.profile_id));
  const byId = new Map((profs ?? []).map((p: any) => [p.id as string, p]));
  for (const p of ok as any[]) {
    const prof: any = byId.get(p.profile_id);
    if (prof) out.set(p.profile_id, { username: p.username, display_name: prof.display_name, avatar_url: p.show_avatar ? prof.avatar_url : null });
  }
  return out;
}

export async function listRecentProjects(limit = 6): Promise<FeedProject[]> {
  // Over-fetch, then drop anything the owner hasn't opted in to sharing.
  const { data } = await db().from("projects").select("id, title, description, image_url, profile_id, created_at").order("created_at", { ascending: false }).limit(60);
  const rows = data ?? [];
  const members = await visibleMembers(rows.map((r: any) => r.profile_id), "show_projects");
  return rows
    .filter((r: any) => members.has(r.profile_id))
    .slice(0, limit)
    .map((r: any) => ({ id: r.id, title: r.title, description: r.description, image_url: r.image_url, created_at: r.created_at, member: members.get(r.profile_id)! }));
}

export async function listRecentBadges(limit = 8): Promise<FeedBadge[]> {
  const { data } = await db()
    .from("member_badges")
    .select("id, profile_id, issued_at, source, badge_definitions(name, icon, color, active)")
    .is("revoked_at", null)
    .order("issued_at", { ascending: false })
    .limit(60);
  const rows = (data ?? []).filter((r: any) => one<any>(r.badge_definitions)?.active);
  const members = await visibleMembers(rows.map((r: any) => r.profile_id), "show_badges");
  return rows
    .filter((r: any) => members.has(r.profile_id))
    .slice(0, limit)
    .map((r: any) => {
      const d = one<any>(r.badge_definitions);
      return { id: r.id, issued_at: r.issued_at, source: r.source, badge: { name: d.name, icon: d.icon, color: d.color }, member: members.get(r.profile_id)! };
    });
}

/** Aggregate counts only — nothing here identifies a member. */
export async function getCommunityHighlights() {
  const [listed, verified, badges] = await Promise.all([
    db().from("public_profiles").select("profile_id", { count: "exact", head: true }).eq("is_public", true).eq("show_in_directory", true),
    db().from("verification_records").select("profile_id", { count: "exact", head: true }).eq("verification_status", "verified"),
    db().from("member_badges").select("id", { count: "exact", head: true }).is("revoked_at", null)
  ]);
  return { listedMembers: listed.count ?? 0, verifiedMembers: verified.count ?? 0, badgesEarned: badges.count ?? 0 };
}
