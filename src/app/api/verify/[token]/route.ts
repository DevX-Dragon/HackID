import { ApiError, json, limit, route } from "@/lib/api";
import { displayLabels, lookupByToken } from "@/lib/verification";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx: { params: { token: string } }) => {
  await limit(req, "verify-lookup", 60, 60);
  const result = await lookupByToken(ctx.params.token);
  if (!result) throw new ApiError(404, "No HackID matches this code");
  return json({
    display_name: result.displayName,
    avatar_url: result.avatarUrl,
    hackid: result.hackid,
    status: result.status,
    status_label: displayLabels[result.status],
    verified_at: result.verifiedAt,
    last_synced_at: result.lastSyncedAt,
    source: "Hack Club Auth"
  });
});
