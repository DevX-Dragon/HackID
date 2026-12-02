import { ApiError, json, limit, parseBody, requireSession, route } from "@/lib/api";
import { db } from "@/lib/db";
import { reportSchema, usernameSchema } from "@/lib/schemas";

export const POST = route(async (req, ctx: { params: { username: string } }) => {
  const s = await requireSession();
  await limit(req, "report", 3600, 5, s.profileId);
  const username = usernameSchema.safeParse(ctx.params.username);
  if (!username.success) throw new ApiError(404, "Member not found");
  const { reason } = await parseBody(req, reportSchema);
  const { data: target } = await db().from("public_profiles").select("profile_id").eq("username", username.data).eq("is_public", true).maybeSingle();
  if (!target) throw new ApiError(404, "Member not found");
  if (target.profile_id === s.profileId) throw new ApiError(400, "You can't report your own profile");
  const { error } = await db().from("reports").insert({ reporter_id: s.profileId, reported_profile_id: target.profile_id, reason });
  if (error) throw new Error(error.message);
  return json({ ok: true }, 201);
});
