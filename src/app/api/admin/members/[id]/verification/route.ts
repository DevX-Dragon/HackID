import { z } from "zod";
import { ApiError, json, limit, parseBody, requireAdmin, route } from "@/lib/api";
import { logActivity } from "@/lib/members";
import { adminVerificationSchema } from "@/lib/schemas";
import { setRevoked } from "@/lib/verification";

export const POST = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireAdmin();
  if (s.adminRole !== "admin") throw new ApiError(403, "Only admins can change HackID standing");
  await limit(req, "admin-verification", 60, 30, s.profileId);
  const id = z.string().uuid().safeParse(ctx.params.id);
  if (!id.success) throw new ApiError(400, "Invalid member id");
  const { action } = await parseBody(req, adminVerificationSchema);
  await setRevoked(id.data, action === "revoke");
  await logActivity(id.data, action === "revoke" ? "hackid_revoked" : "hackid_restored", `by ${s.profileId}`);
  return json({ ok: true });
});
