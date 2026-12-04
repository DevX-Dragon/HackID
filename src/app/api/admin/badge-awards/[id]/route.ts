import { z } from "zod";
import { ApiError, json, limit, parseBody, requireFullAdmin, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { setAwardRevoked } from "@/lib/badges";
import { awardActionSchema } from "@/lib/schemas";

export const POST = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireFullAdmin();
  await limit(req, "admin-badge-award", 60, 60, s.profileId);
  const id = z.string().uuid().safeParse(ctx.params.id);
  if (!id.success) throw new ApiError(400, "Invalid award id");
  const { action, reason } = await parseBody(req, awardActionSchema);
  const r = await setAwardRevoked(s.profileId, id.data, action === "revoke", reason ?? null);
  await audit(s, action === "revoke" ? "badge.revoked" : "badge.restored", "profile", r.profileId, { badge: r.slug, reason: reason ?? null });
  return json({ ok: true });
});
