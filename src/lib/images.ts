import sharp from "sharp";
import { ApiError } from "./api";
import { randomToken } from "./crypto";
import { db } from "./db";

export const IMAGE_MAX_BYTES = 4 * 1024 * 1024;
const BUCKET = "portfolio";
const MARKER = `/${BUCKET}/`;

export async function readImageUpload(req: Request, width: number, height: number, quality = 82): Promise<Buffer> {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "Choose an image to upload");
  if (file.size > IMAGE_MAX_BYTES) throw new ApiError(413, "Image must be under 4 MB");
  const input = Buffer.from(await file.arrayBuffer());
  try {
    const opts = { limitInputPixels: 40_000_000 };
    const meta = await sharp(input, opts).metadata();
    if (!meta.format || !["jpeg", "png", "webp", "gif"].includes(meta.format)) throw new Error("format");
    return await sharp(input, opts).rotate().resize(width, height, { fit: "cover" }).webp({ quality }).toBuffer();
  } catch {
    throw new ApiError(400, "That file isn't a supported image (JPEG, PNG, WebP or GIF)");
  }
}

export async function uploadPortfolioImage(profileId: string, kind: "cover" | "project", data: Buffer) {
  const path = `${profileId}/${kind}-${randomToken(9)}.webp`;
  const { error } = await db().storage.from(BUCKET).upload(path, data, { contentType: "image/webp", upsert: false });
  if (error) throw new Error(error.message);
  return db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function removePortfolioImage(profileId: string, publicUrl: string | null | undefined) {
  if (!publicUrl || !publicUrl.includes(MARKER)) return;
  const path = decodeURIComponent(publicUrl.split(MARKER)[1] ?? "");
  if (!path.startsWith(`${profileId}/`) || path.includes("..")) return;
  await db().storage.from(BUCKET).remove([path]);
}
