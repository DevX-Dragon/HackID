import { z } from "zod";
import { ApiError, json, limit, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { requireManagedEvent } from "@/lib/events";

// Remove a mistaken check-in. Scoped to the event the caller manages; audited.
export const DELETE = route(async (req, ctx: { params: { id: string; profileId: string } }) => {
  const { s, event } = await requireManagedEvent(ctx.params.id);
  await limit(req, "event-attendance-remove", 60, 60, s.profileId);
  const pid = z.string().uuid().safeParse(ctx.params.profileId);
  if (!pid.success) throw new ApiError(400, "Invalid member id");
  const { data } = await db().from("event_attendance").delete().eq("event_id", event.id).eq("profile_id", pid.data).select("id").maybeSingle();
  if (!data) throw new ApiError(404, "No such check-in");
  await audit(s, "attendance.removed", "event", event.id, { member: pid.data });
  return json({ ok: true });
});
