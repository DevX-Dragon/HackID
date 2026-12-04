import { json, limit, requireFullAdmin, route } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const s = await requireFullAdmin();
  await limit(req, "admin-badges", 60, 120, s.profileId);
  const { data: defs, error } = await db().from("badge_definitions").select("id, slug, name, description, icon, color, kind, auto_rule, active").order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  const counts = await Promise.all(
    (defs ?? []).map((d: any) => db().from("member_badges").select("id", { count: "exact", head: true }).eq("badge_id", d.id).is("revoked_at", null))
  );
  return json({ badges: (defs ?? []).map((d: any, i: number) => ({ ...d, awarded: counts[i].count ?? 0 })) });
});
