import { z } from "zod";
import { ApiError, json, limit, parseBody, requireAdmin, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { featuredSchema } from "@/lib/schemas";

export const POST = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireAdmin();
  if (s.adminRole !== "admin") throw new ApiError(403, "Only admins can feature members");
  await limit(req, "admin-featured", 60, 60, s.profileId);
  const id = z.string().uuid().safeParse(ctx.params.id);
  if (!id.success) throw new ApiError(400, "Invalid member id");
  const { featured } = await parseBody(req, featuredSchema);

  if (featured) {
    const [{ data: pub }, { data: rec }] = await Promise.all([
      db().from("public_profiles").select("is_public, show_in_directory").eq("profile_id", id.data).maybeSingle(),
      db().from("verification_records").select("verification_status").eq("profile_id", id.data).maybeSingle()
    ]);
    if (!pub) throw new ApiError(404, "Member not found");
    if (!pub.is_public || !pub.show_in_directory) throw new ApiError(409, "This member's profile isn't public and listed, so it can't be featured");
    if (rec?.verification_status === "revoked") throw new ApiError(409, "Revoked members can't be featured");
  }

  const { error } = await db()
    .from("public_profiles")
    .update({ featured_at: featured ? new Date().toISOString() : null })
    .eq("profile_id", id.data);
  if (error) throw new Error(error.message);
  await audit(s, featured ? "member.featured" : "member.unfeatured", "profile", id.data);
  return json({ ok: true });
});
