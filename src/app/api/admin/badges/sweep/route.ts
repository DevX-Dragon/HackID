import { json, limit, requireFullAdmin, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { awardVerifiedBadges } from "@/lib/badges";

export const POST = route(async (req) => {
  const s = await requireFullAdmin();
  await limit(req, "admin-badge-sweep", 300, 5, s.profileId);
  const awarded = await awardVerifiedBadges();
  await audit(s, "badge.sweep", "badge", null, { awarded });
  return json({ awarded });
});
