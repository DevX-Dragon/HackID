import { json, limit, parseBody, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { listManagedEvents, requireOrganizer } from "@/lib/events";
import { eventCreateSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const s = await requireOrganizer();
  await limit(req, "events-list", 60, 120, s.profileId);
  return json({ events: await listManagedEvents(s) });
});

export const POST = route(async (req) => {
  const s = await requireOrganizer();
  await limit(req, "event-create", 3600, 30, s.profileId);
  const body = await parseBody(req, eventCreateSchema);
  const { data, error } = await db()
    .from("events")
    .insert({
      title: body.title,
      description: body.description ?? null,
      location: body.location ?? null,
      starts_at: body.starts_at,
      ends_at: body.ends_at ?? null,
      require_verified: body.require_verified ?? true,
      created_by: s.profileId
    })
    .select("id, title, description, location, starts_at, ends_at, status, require_verified, created_by, created_at")
    .single();
  if (error) throw new Error(error.message);
  await audit(s, "event.created", "event", data.id, { title: data.title });
  return json({ event: data }, 201);
});
