import { json, requireAdmin, route } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin();
  const { data, error } = await db()
    .from("reports")
    .select("id, reason, status, created_at, reported:profiles!reports_reported_profile_id_fkey(id, display_name, username), reporter:profiles!reports_reporter_id_fkey(display_name, username)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return json({ reports: data ?? [] });
});
