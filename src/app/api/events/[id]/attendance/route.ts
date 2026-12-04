import { json, limit, parseBody, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { checkInManually, listAttendance, requireManagedEvent } from "@/lib/events";
import { manualCheckInSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx: { params: { id: string } }) => {
  const { s, event } = await requireManagedEvent(ctx.params.id);
  await limit(req, "event-attendance", 60, 120, s.profileId);
  return json(await listAttendance(event.id));
});

// Manual check-in. Same eligibility rules as QR; recorded with method "manual" and audited.
export const POST = route(async (req, ctx: { params: { id: string } }) => {
  const { s, event } = await requireManagedEvent(ctx.params.id);
  await limit(req, "event-manual-checkin", 60, 60, s.profileId);
  const { profile_id } = await parseBody(req, manualCheckInSchema);
  const result = await checkInManually(event, s.profileId, profile_id);
  if (result.status === "checked_in") await audit(s, "attendance.manual_added", "event", event.id, { member: profile_id });
  return json({ result });
});
