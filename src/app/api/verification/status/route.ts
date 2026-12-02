import { json, requireSession, route } from "@/lib/api";
import { db } from "@/lib/db";
import { displayLabels, providerLabels } from "@/lib/verification";
import type { ProviderStatus } from "@/lib/hca";
import type { VerificationDisplay } from "@/types";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const s = await requireSession();
  const [{ data: m }, { data: r }] = await Promise.all([
    db().from("memberships").select("provider_verification_status, last_synced_at, provider").eq("profile_id", s.profileId).single(),
    db().from("verification_records").select("verification_status, verified_at").eq("profile_id", s.profileId).single()
  ]);
  return json({
    provider: m!.provider,
    provider_status: m!.provider_verification_status,
    provider_label: providerLabels[m!.provider_verification_status as ProviderStatus],
    display_status: r!.verification_status,
    display_label: displayLabels[r!.verification_status as VerificationDisplay],
    verified_at: r!.verified_at,
    last_synced_at: m!.last_synced_at
  });
});
