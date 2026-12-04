import { z } from "zod";
import { ApiError, json, limit, parseBody, requireFullAdmin, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { organizerSchema } from "@/lib/schemas";

export const POST = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireFullAdmin();
  await limit(req, "admin-organizer", 60, 60, s.profileId);
  const id = z.string().uuid().safeParse(ctx.params.id);
  if (!id.success) throw new ApiError(400, "Invalid member id");
  const { organizer } = await parseBody(req, organizerSchema);
  if (organizer) {
    const { data: p } = await db().from("profiles").select("id").eq("id", id.data).maybeSingle();
    if (!p) throw new ApiError(404, "Member not found");
    const { error } = await db().from("event_organizers").upsert({ profile_id: id.data, granted_by: s.profileId }, { onConflict: "profile_id", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  } else {
    await db().from("event_organizers").delete().eq("profile_id", id.data);
  }
  await audit(s, organizer ? "organizer.granted" : "organizer.revoked", "profile", id.data);
  return json({ ok: true });
});
