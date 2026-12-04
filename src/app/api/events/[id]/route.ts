import { json, limit, parseBody, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { requireManagedEvent } from "@/lib/events";
import { eventPatchSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export const GET = route(async (_req, ctx: { params: { id: string } }) => {
  const { event } = await requireManagedEvent(ctx.params.id);
  return json({ event });
});

export const PATCH = route(async (req, ctx: { params: { id: string } }) => {
  const { s, event } = await requireManagedEvent(ctx.params.id);
  await limit(req, "event-update", 600, 60, s.profileId);
  const patch = await parseBody(req, eventPatchSchema);
  const starts = patch.starts_at ?? event.starts_at;
  const ends = patch.ends_at === undefined ? event.ends_at : patch.ends_at;
  if (ends && new Date(ends) <= new Date(starts)) return json({ error: "End must be after start" }, 400);
  const { data, error } = await db()
    .from("events")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", event.id)
    .select("id, title, description, location, starts_at, ends_at, status, require_verified, created_by, created_at")
    .single();
  if (error) throw new Error(error.message);
  await audit(s, patch.status && patch.status !== event.status ? `event.${patch.status}` : "event.updated", "event", event.id, { fields: Object.keys(patch).join(",") });
  return json({ event: data });
});
