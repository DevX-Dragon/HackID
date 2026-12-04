import { json, limit, requireAdmin, route } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const s = await requireAdmin();
  await limit(req, "admin-members", 60, 120, s.profileId);
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").replace(/[%,()*]/g, " ").trim().slice(0, 60);
  const page = Math.max(1, Math.min(500, Number(url.searchParams.get("page") ?? 1) || 1));
  let query = db()
    .from("profiles")
    .select("id, display_name, username, email, slack_id, hackclub_identity_id, created_at, last_login_at, memberships(hackid, provider_verification_status, membership_status, last_synced_at), verification_records(verification_status), public_profiles(is_public, show_in_directory, featured_at), event_organizers(profile_id)", { count: "exact" });
  if (q) query = query.or(`display_name.ilike.%${q}%,username.ilike.%${q}%,slack_id.ilike.%${q}%,email.ilike.%${q}%`);
  const from = (page - 1) * 25;
  const { data, count, error } = await query.order("created_at", { ascending: false }).range(from, from + 24);
  if (error) throw new Error(error.message);
  const [{ count: total }, { count: openReports }, { data: recent }] = await Promise.all([
    db().from("profiles").select("id", { count: "exact", head: true }),
    db().from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    db().from("activity_events").select("kind, detail, created_at, profile_id").order("created_at", { ascending: false }).limit(15)
  ]);
  return json({ members: data ?? [], count: count ?? 0, totals: { members: total ?? 0, openReports: openReports ?? 0 }, activity: recent ?? [] });
});
