import { z } from "zod";
import { ApiError, json, limit, requireSession, route } from "@/lib/api";
import { db } from "@/lib/db";
import { readImageUpload, removePortfolioImage, uploadPortfolioImage } from "@/lib/images";

export const runtime = "nodejs";

async function ownedProject(rawId: string, profileId: string) {
  const id = z.string().uuid().safeParse(rawId);
  if (!id.success) throw new ApiError(400, "Invalid project id");
  const { data } = await db().from("projects").select("id, image_url").eq("id", id.data).eq("profile_id", profileId).maybeSingle();
  if (!data) throw new ApiError(404, "Project not found");
  return data as { id: string; image_url: string | null };
}

export const POST = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireSession();
  await limit(req, "project-image", 600, 20, s.profileId);
  const project = await ownedProject(ctx.params.id, s.profileId);
  const image = await readImageUpload(req, 1200, 675);
  const url = await uploadPortfolioImage(s.profileId, "project", image);
  const { error } = await db().from("projects").update({ image_url: url }).eq("id", project.id).eq("profile_id", s.profileId);
  if (error) throw new Error(error.message);
  await removePortfolioImage(s.profileId, project.image_url);
  return json({ image_url: url });
});

export const DELETE = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireSession();
  await limit(req, "project-image-delete", 600, 30, s.profileId);
  const project = await ownedProject(ctx.params.id, s.profileId);
  await db().from("projects").update({ image_url: null }).eq("id", project.id).eq("profile_id", s.profileId);
  await removePortfolioImage(s.profileId, project.image_url);
  return json({ ok: true });
});
