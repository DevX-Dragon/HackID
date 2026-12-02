import sharp from "sharp";
import { ApiError, json, limit, requireSession, route } from "@/lib/api";
import { randomToken } from "@/lib/crypto";
import { db } from "@/lib/db";
import { logActivity } from "@/lib/members";

export const runtime = "nodejs";
const MAX_BYTES = 4 * 1024 * 1024;

export const POST = route(async (req) => {
  const s = await requireSession();
  await limit(req, "avatar-upload", 600, 10, s.profileId);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "Choose an image to upload");
  if (file.size > MAX_BYTES) throw new ApiError(413, "Image must be under 4 MB");

  const input = Buffer.from(await file.arrayBuffer());
  let output: Buffer;
  try {
    const meta = await sharp(input, { limitInputPixels: 40_000_000 }).metadata();
    if (!meta.format || !["jpeg", "png", "webp", "gif"].includes(meta.format)) throw new Error("format");
    output = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(512, 512, { fit: "cover" })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new ApiError(400, "That file isn't a supported image (JPEG, PNG, WebP or GIF)");
  }

  const path = `${s.profileId}/${randomToken(9)}.webp`;
  const { error } = await db().storage.from("avatars").upload(path, output, { contentType: "image/webp", upsert: false });
  if (error) throw new Error(error.message);
  const { data } = db().storage.from("avatars").getPublicUrl(path);

  const { data: prev } = await db().from("profiles").select("avatar_url").eq("id", s.profileId).single();
  await db().from("profiles").update({ avatar_url: data.publicUrl }).eq("id", s.profileId);
  const marker = "/avatars/";
  const old = prev?.avatar_url?.includes(marker) ? prev.avatar_url.split(marker)[1] : null;
  if (old && old.startsWith(`${s.profileId}/`)) await db().storage.from("avatars").remove([old]);
  await logActivity(s.profileId, "avatar_updated");
  return json({ avatar_url: data.publicUrl });
});

export const DELETE = route(async () => {
  const s = await requireSession();
  const { data } = await db().from("profiles").select("slack_id").eq("id", s.profileId).single();
  const { cachetAvatar } = await import("@/lib/members");
  await db()
    .from("profiles")
    .update({ avatar_url: data?.slack_id ? cachetAvatar(data.slack_id) : null })
    .eq("id", s.profileId);
  return json({ ok: true });
});
