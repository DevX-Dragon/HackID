import { decrypt, encrypt, randomToken, sha256 } from "./crypto";
import { db } from "./db";
import { touchWalletPass } from "./wallet/service";
import { appUrl } from "./env";
import { fetchIdentity, type ProviderStatus } from "./hca";
import { getValidAccessToken } from "./session";
import type { VerificationDisplay } from "@/types";

export function toDisplayStatus(provider: ProviderStatus): Exclude<VerificationDisplay, "revoked"> {
  if (provider === "verified") return "verified";
  if (provider === "pending") return "pending";
  return "not_verified";
}

export { providerLabels, displayLabels } from "./labels";

export function newVerificationToken() {
  const raw = randomToken(32);
  return { raw, hash: sha256(raw), enc: encrypt(raw) };
}

export function verifyUrl(token: string) {
  return `${appUrl()}/verify/${token}`;
}

export function tokenFromEnc(enc: string) {
  return decrypt(enc);
}

export async function applyProviderStatus(profileId: string, status: ProviderStatus) {
  const now = new Date().toISOString();
  await db()
    .from("memberships")
    .update({ provider_verification_status: status, last_synced_at: now })
    .eq("profile_id", profileId);

  const { data: rec } = await db()
    .from("verification_records")
    .select("verification_status, verified_at")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (!rec || rec.verification_status === "revoked") return;

  const next = toDisplayStatus(status);
  await db()
    .from("verification_records")
    .update({
      verification_status: next,
      verified_at: next === "verified" ? rec.verified_at ?? now : null
    })
    .eq("profile_id", profileId);
  if (next !== rec.verification_status) await touchWalletPass(profileId);
}

export async function syncVerification(profileId: string, sessionId: string) {
  const token = await getValidAccessToken(sessionId);
  if (!token) return { ok: false as const, reason: "session_expired" as const };
  const identity = await fetchIdentity(token);
  if (!identity.verificationStatus) return { ok: false as const, reason: "scope_missing" as const };
  await applyProviderStatus(profileId, identity.verificationStatus);
  return { ok: true as const, status: identity.verificationStatus };
}

export async function setRevoked(profileId: string, revoked: boolean) {
  try {
    return await setRevokedInner(profileId, revoked);
  } finally {
    await touchWalletPass(profileId);
  }
}

async function setRevokedInner(profileId: string, revoked: boolean) {
  const { data: m } = await db()
    .from("memberships")
    .select("provider_verification_status")
    .eq("profile_id", profileId)
    .single();
  if (!m) return;
  if (revoked) {
    await db().from("verification_records").update({ verification_status: "revoked", verified_at: null }).eq("profile_id", profileId);
    await db().from("memberships").update({ membership_status: "suspended" }).eq("profile_id", profileId);
    // Outstanding check-in codes die with the credential.
    await db().from("checkin_tokens").delete().eq("profile_id", profileId);
  } else {
    await db().from("memberships").update({ membership_status: "active" }).eq("profile_id", profileId);
    const next = toDisplayStatus(m.provider_verification_status as ProviderStatus);
    await db()
      .from("verification_records")
      .update({ verification_status: next, verified_at: next === "verified" ? new Date().toISOString() : null })
      .eq("profile_id", profileId);
  }
}

export async function lookupByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) return null;
  const { data: rec } = await db()
    .from("verification_records")
    .select("profile_id, verification_status, verified_at")
    .eq("verification_token_hash", sha256(token))
    .maybeSingle();
  if (!rec) return null;
  const [{ data: profile }, { data: membership }, { data: pub }] = await Promise.all([
    db().from("profiles").select("display_name, avatar_url").eq("id", rec.profile_id).single(),
    db().from("memberships").select("hackid, last_synced_at, provider").eq("profile_id", rec.profile_id).single(),
    db().from("public_profiles").select("show_avatar").eq("profile_id", rec.profile_id).single()
  ]);
  if (!profile || !membership) return null;
  return {
    displayName: profile.display_name as string,
    avatarUrl: pub?.show_avatar ? (profile.avatar_url as string | null) : null,
    hackid: membership.hackid as string,
    status: rec.verification_status as VerificationDisplay,
    verifiedAt: rec.verified_at as string | null,
    lastSyncedAt: membership.last_synced_at as string | null,
    source: membership.provider as string
  };
}
