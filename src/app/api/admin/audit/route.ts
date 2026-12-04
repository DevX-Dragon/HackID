import { json, limit, requireFullAdmin, route } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const s = await requireFullAdmin();
  await limit(req, "admin-audit", 60, 60, s.profileId);
  const { data, error } = await db().from("audit_log").select("id, actor_username, action, target_type, target_id, detail, created_at").order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return json({ entries: data ?? [] });
});
