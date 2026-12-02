import { z } from "zod";
import { ApiError, json, requireSession, route } from "@/lib/api";
import { db } from "@/lib/db";

export const DELETE = route(async (_req, ctx: { params: { id: string } }) => {
  const s = await requireSession();
  const id = z.string().uuid().safeParse(ctx.params.id);
  if (!id.success) throw new ApiError(400, "Invalid project id");
  await db().from("projects").delete().eq("id", id.data).eq("profile_id", s.profileId);
  return json({ ok: true });
});
