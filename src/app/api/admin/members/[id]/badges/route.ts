import { z } from "zod";
import { ApiError, json, limit, parseBody, requireFullAdmin, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getBadgeHistory, getMemberBadges, issueManualBadge } from "@/lib/badges";
import { db } from "@/lib/db";
import { issueBadgeSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

function memberId(raw: string) {
  const id = z.string().uuid().safeParse(raw);
  if (!id.success) throw new ApiError(400, "Invalid member id");
  return id.data;
}

export const GET = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireFullAdmin();
  await limit(req, "admin-member-badges", 60, 120, s.profileId);
  const id = memberId(ctx.params.id);
  const [awards, history, { data: definitions }] = await Promise.all([
    getMemberBadges(id, true),
    getBadgeHistory(id),
    db().from("badge_definitions").select("id, slug, name, kind, active").order("created_at", { ascending: true })
  ]);
  return json({ awards, history, definitions: definitions ?? [] });
});

export const POST = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireFullAdmin();
  await limit(req, "admin-badge-issue", 60, 60, s.profileId);
  const id = memberId(ctx.params.id);
  const body = await parseBody(req, issueBadgeSchema);
  const result = await issueManualBadge(s.profileId, id, body.badge_id, body.note ?? null);
  await audit(s, `badge.${result.action}`, "profile", id, { badge: result.slug });
  return json({ ok: true }, 201);
});
