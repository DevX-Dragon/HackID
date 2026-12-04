import { json, limit, requireSession, route } from "@/lib/api";
import { db } from "@/lib/db";
import { readImageUpload, removePortfolioImage, uploadPortfolioImage } from "@/lib/images";
import { logActivity } from "@/lib/members";

export const runtime = "nodejs";

export const POST = route(async (req) => {
  const s = await requireSession();
  await limit(req, "cover-upload", 600, 10, s.profileId);
  const image = await readImageUpload(req, 1500, 500);
  const url = await uploadPortfolioImage(s.profileId, "cover", image);
  const { data: prev } = await db().from("profiles").select("cover_url").eq("id", s.profileId).single();
  const { error } = await db().from("profiles").update({ cover_url: url }).eq("id", s.profileId);
  if (error) throw new Error(error.message);
  await removePortfolioImage(s.profileId, prev?.cover_url);
  await logActivity(s.profileId, "cover_updated");
  return json({ cover_url: url });
});

export const DELETE = route(async (req) => {
  const s = await requireSession();
  await limit(req, "cover-delete", 600, 20, s.profileId);
  const { data: prev } = await db().from("profiles").select("cover_url").eq("id", s.profileId).single();
  await db().from("profiles").update({ cover_url: null }).eq("id", s.profileId);
  await removePortfolioImage(s.profileId, prev?.cover_url);
  return json({ ok: true });
});
