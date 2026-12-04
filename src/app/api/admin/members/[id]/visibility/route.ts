import { z } from "zod";
import { ApiError, json, limit, parseBody, requireAdmin, route } from "@/lib/api";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { logActivity } from "@/lib/members";

const schema = z.object({ is_public: z.boolean() }).strict();

export const POST = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireAdmin();
  await limit(req, "admin-visibility", 60, 60, s.profileId);
  const id = z.string().uuid().safeParse(ctx.params.id);
  if (!id.success) throw new ApiError(400, "Invalid member id");
  const { is_public } = await parseBody(req, schema);
  await db().from("public_profiles").update({ is_public }).eq("profile_id", id.data);
  await logActivity(id.data, is_public ? "profile_published_by_admin" : "profile_hidden_by_admin", `by ${s.profileId}`);
  await audit(s, is_public ? "member.published" : "member.hidden", "profile", id.data);
  return json({ ok: true });
});
