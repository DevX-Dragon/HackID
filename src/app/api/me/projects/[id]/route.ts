import { z } from "zod";
import { ApiError, json, limit, parseBody, requireSession, route } from "@/lib/api";
import { db } from "@/lib/db";
import { removePortfolioImage } from "@/lib/images";
import { projectPatchSchema } from "@/lib/schemas";

const idSchema = z.string().uuid();

export const PATCH = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireSession();
  await limit(req, "project-update", 600, 60, s.profileId);
  const id = idSchema.safeParse(ctx.params.id);
  if (!id.success) throw new ApiError(400, "Invalid project id");
  const patch = await parseBody(req, projectPatchSchema);
  // Ownership is part of the WHERE clause: another member's project id matches zero rows.
  const { data, error } = await db()
    .from("projects")
    .update(patch)
    .eq("id", id.data)
    .eq("profile_id", s.profileId)
    .select("id, title, description, url, image_url, created_at")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError(404, "Project not found");
  return json({ project: data });
});

export const DELETE = route(async (_req, ctx: { params: { id: string } }) => {
  const s = await requireSession();
  const id = idSchema.safeParse(ctx.params.id);
  if (!id.success) throw new ApiError(400, "Invalid project id");
  const { data } = await db().from("projects").delete().eq("id", id.data).eq("profile_id", s.profileId).select("image_url").maybeSingle();
  await removePortfolioImage(s.profileId, data?.image_url);
  return json({ ok: true });
});
