import { limit, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { listAttendance, requireManagedEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx: { params: { id: string } }) => {
  const { s, event } = await requireManagedEvent(ctx.params.id);
  await limit(req, "event-export", 300, 20, s.profileId);
  const { rows } = await listAttendance(event.id);
  // Deliberately no email or Slack ID: attendance needs identity, not contact details.
  const csv = toCsv([
    ["hackid", "display_name", "username", "checked_in_at", "method", "checked_in_by"],
    ...rows.map((r) => [r.hackid, r.display_name, r.username, r.checked_in_at, r.method, r.checked_in_by ?? ""])
  ]);
  await audit(s, "attendance.exported", "event", event.id, { rows: rows.length });
  const slug = event.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "event";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-${slug}.csv"`,
      "Cache-Control": "no-store"
    }
  });
});
