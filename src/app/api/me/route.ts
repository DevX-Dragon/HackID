import { json, requireSession, route } from "@/lib/api";
import { getOverview, profileCompletion } from "@/lib/members";
import { providerLabels } from "@/lib/verification";
import type { ProviderStatus } from "@/lib/hca";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const s = await requireSession();
  const o = await getOverview(s.profileId);
  const { email, hackclub_identity_id, ...profile } = o.profile;
  return json({
    profile: { ...profile, email },
    hackid: o.membership.hackid,
    memberSince: o.membership.member_since,
    slack: { linked: !!o.profile.slack_id, id: o.profile.slack_id },
    verification: {
      provider_status: o.membership.provider_verification_status,
      label: providerLabels[o.membership.provider_verification_status as ProviderStatus],
      display_status: o.record.verification_status,
      last_synced_at: o.membership.last_synced_at
    },
    public: o.pub,
    projects: o.projects,
    completion: profileCompletion(o),
    isAdmin: s.isAdmin
  });
});
