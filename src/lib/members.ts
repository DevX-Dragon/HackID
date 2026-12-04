import QRCode from "qrcode";
import { db, must } from "./db";
import type { HcaIdentity } from "./hca";
import { memo } from "./memo";
import { touchWalletPass } from "./wallet/service";
import { awardVerifiedBadges, getMemberBadges } from "./badges";
import { cleanTerm, hackIdFragment } from "./search";
import type { ProfilePatch } from "./schemas";
import { applyProviderStatus, newVerificationToken, tokenFromEnc, verifyUrl } from "./verification";
import type { CardData, CardSettings, PublicProfileSettings, VerificationDisplay } from "@/types";

export function cachetAvatar(slackId: string) {
  return `https://cachet.dunkirk.sh/users/${encodeURIComponent(slackId)}/r`;
}

export function slugifyUsername(input: string) {
  const base = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 22);
  return base.length >= 3 ? base : `hacker-${base}`.replace(/-$/, "").padEnd(6, "0");
}

function isUnique(error: { code?: string; message?: string } | null, column?: string) {
  if (!error || error.code !== "23505") return false;
  return column ? (error.message ?? "").includes(column) : true;
}

export async function upsertFromIdentity(identity: HcaIdentity) {
  const displayName = [identity.firstName, identity.lastName].filter(Boolean).join(" ").trim() || "Hack Clubber";

  const found = await db().from("profiles").select("id, avatar_url").eq("hackclub_identity_id", identity.id).maybeSingle();
  let profileId = found.data?.id as string | undefined;
  let created = false;
  let slackConflict = false;

  if (profileId) {
    const update: Record<string, unknown> = {
      first_name: identity.firstName,
      last_name: identity.lastName,
      last_login_at: new Date().toISOString()
    };
    if (identity.email) update.email = identity.email;
    if (identity.slackId) {
      update.slack_id = identity.slackId;
      if (!found.data?.avatar_url) update.avatar_url = cachetAvatar(identity.slackId);
    }
    let res = await db().from("profiles").update(update).eq("id", profileId);
    if (isUnique(res.error, "slack_id")) {
      slackConflict = true;
      delete update.slack_id;
      delete update.avatar_url;
      res = await db().from("profiles").update(update).eq("id", profileId);
    }
    if (res.error) throw new Error(`profile update: ${res.error.message}`);
  } else {
    const base = slugifyUsername(identity.firstName || identity.slackId || "hacker");
    for (let attempt = 0; attempt < 6 && !profileId; attempt++) {
      const username = attempt === 0 ? base : `${base.slice(0, 24)}-${Math.floor(1000 + Math.random() * 9000)}`;
      const res = await db()
        .from("profiles")
        .insert({
          hackclub_identity_id: identity.id,
          slack_id: identity.slackId,
          first_name: identity.firstName,
          last_name: identity.lastName,
          display_name: displayName,
          username,
          email: identity.email,
          avatar_url: identity.slackId ? cachetAvatar(identity.slackId) : null,
          last_login_at: new Date().toISOString()
        })
        .select("id")
        .single();
      if (res.data) {
        profileId = res.data.id;
        created = true;
      } else if (isUnique(res.error, "hackclub_identity_id")) {
        const again = await db().from("profiles").select("id").eq("hackclub_identity_id", identity.id).single();
        profileId = again.data?.id;
      } else if (isUnique(res.error, "slack_id")) {
        slackConflict = true;
        const retry = await db()
          .from("profiles")
          .insert({
            hackclub_identity_id: identity.id,
            first_name: identity.firstName,
            last_name: identity.lastName,
            display_name: displayName,
            username,
            email: identity.email,
            last_login_at: new Date().toISOString()
          })
          .select("id")
          .single();
        if (retry.data) {
          profileId = retry.data.id;
          created = true;
        }
      } else if (!isUnique(res.error, "username")) {
        throw new Error(`profile insert: ${res.error?.message}`);
      }
    }
    if (!profileId) throw new Error("Could not allocate a username");

    if (created) {
      const token = newVerificationToken();
      const steps = await Promise.all([
        db().from("memberships").insert({ profile_id: profileId }),
        db().from("verification_records").insert({
          profile_id: profileId,
          verification_token_hash: token.hash,
          verification_token_enc: token.enc
        }),
        db().from("card_customizations").insert({ profile_id: profileId }),
        db()
          .from("public_profiles")
          .insert({ profile_id: profileId, username: (await db().from("profiles").select("username").eq("id", profileId).single()).data!.username })
      ]);
      const failed = steps.find((s) => s.error);
      if (failed?.error) {
        await db().from("profiles").delete().eq("id", profileId);
        throw new Error(`account setup: ${failed.error.message}`);
      }
    }
  }

  if (identity.verificationStatus) await applyProviderStatus(profileId, identity.verificationStatus);
  // Verified badges come from data we hold; a failure here must never block sign-in.
  try {
    await awardVerifiedBadges({ profileId });
  } catch (e) {
    console.error("verified badge award failed", e);
  }
  await logActivity(profileId, created ? "account_created" : "signed_in");
  return { profileId, created, slackConflict, slackMissing: !identity.slackId };
}

export async function logActivity(profileId: string | null, kind: string, detail?: string) {
  await db().from("activity_events").insert({ profile_id: profileId, kind, detail: detail ?? null });
}

export const getOverview = memo(async (profileId: string) => {
  const [profile, membership, record, card, pub, projects, activity] = await Promise.all([
    db().from("profiles").select("*").eq("id", profileId).single(),
    db().from("memberships").select("*").eq("profile_id", profileId).single(),
    db().from("verification_records").select("verification_status, verified_at, verification_token_enc").eq("profile_id", profileId).single(),
    db().from("card_customizations").select("*").eq("profile_id", profileId).single(),
    db().from("public_profiles").select("*").eq("profile_id", profileId).single(),
    db().from("projects").select("id, title, description, url, image_url, created_at").eq("profile_id", profileId).order("created_at", { ascending: false }),
    db().from("activity_events").select("kind, detail, created_at").eq("profile_id", profileId).order("created_at", { ascending: false }).limit(6)
  ]);
  return {
    profile: must(profile, "profile"),
    membership: must(membership, "membership"),
    record: must(record, "verification"),
    card: must(card, "card"),
    pub: must(pub, "public settings"),
    projects: projects.data ?? [],
    activity: activity.data ?? []
  };
});

export function profileCompletion(o: Awaited<ReturnType<typeof getOverview>>) {
  const p = o.profile;
  const checks = [
    !!p.avatar_url,
    !!p.bio,
    !!p.country,
    (p.skills as string[]).length > 0,
    (p.interests as string[]).length > 0,
    o.projects.length > 0,
    o.pub.is_public
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export async function makeQr(token: string, dark = "#1f2d3d", light = "#ffffff") {
  return QRCode.toDataURL(verifyUrl(token), {
    margin: 1,
    width: 512,
    errorCorrectionLevel: "M",
    color: { dark, light }
  });
}

export async function getCardData(profileId: string): Promise<CardData> {
  const o = await getOverview(profileId);
  const token = tokenFromEnc(o.record.verification_token_enc);
  return {
    displayName: o.profile.display_name,
    username: o.profile.username,
    hackid: o.membership.hackid,
    country: o.profile.country,
    memberSince: o.membership.member_since,
    avatarUrl: o.profile.avatar_url,
    verification: o.record.verification_status as VerificationDisplay,
    qrDataUrl: await makeQr(token),
    settings: {
      template: o.card.template,
      theme: o.card.theme,
      accent_color: o.card.accent_color,
      layout: o.card.layout,
      visibility_settings: o.card.visibility_settings
    } as CardSettings
  };
}

export async function updateProfile(profileId: string, patch: ProfilePatch) {
  const { public: pubPatch, username, ...rest } = patch;
  const update: Record<string, unknown> = { ...rest };
  if (username) update.username = username;
  if (Object.keys(update).length) {
    const res = await db().from("profiles").update(update).eq("id", profileId);
    if (isUnique(res.error, "username")) return { ok: false as const, error: "That username is taken" };
    if (res.error) throw new Error(res.error.message);
  }
  if (username) {
    const r = await db().from("public_profiles").update({ username }).eq("profile_id", profileId);
    if (r.error) throw new Error(r.error.message);
  }
  if (pubPatch && Object.keys(pubPatch).length) {
    const r = await db().from("public_profiles").update(pubPatch).eq("profile_id", profileId);
    if (r.error) throw new Error(r.error.message);
  }
  if (rest.display_name !== undefined) await touchWalletPass(profileId);
  await logActivity(profileId, "profile_updated");
  return { ok: true as const };
}

export async function updateCard(profileId: string, patch: Record<string, unknown>) {
  const r = await db().from("card_customizations").update(patch).eq("profile_id", profileId);
  if (r.error) throw new Error(r.error.message);
  await touchWalletPass(profileId);
  await logActivity(profileId, "card_updated");
}

export interface PublicMember {
  username: string;
  display_name: string;
  avatar_url: string | null;
  country: string | null;
  bio: string | null;
  skills: string[];
  interests: string[];
  verification: VerificationDisplay;
  hackid: string;
}

async function toPublicMember(profileId: string, pub: PublicProfileSettings & { username: string }): Promise<PublicMember & { hackid: string }> {
  const [{ data: p }, { data: m }, { data: r }] = await Promise.all([
    db().from("profiles").select("display_name, avatar_url, country, bio, skills, interests").eq("id", profileId).single(),
    db().from("memberships").select("hackid").eq("profile_id", profileId).single(),
    db().from("verification_records").select("verification_status").eq("profile_id", profileId).single()
  ]);
  return {
    username: pub.username,
    display_name: p!.display_name,
    avatar_url: pub.show_avatar ? p!.avatar_url : null,
    country: pub.show_country ? p!.country : null,
    bio: pub.show_bio ? p!.bio : null,
    skills: pub.show_skills ? p!.skills : [],
    interests: pub.show_interests ? p!.interests : [],
    verification: r!.verification_status as VerificationDisplay,
    hackid: m!.hackid
  };
}

const DIRECTORY_SELECT =
  "id, username, display_name, avatar_url, country, bio, skills, interests, public_profiles!inner(is_public, show_in_directory, show_avatar, show_country, show_bio, show_skills, show_interests), verification_records(verification_status), memberships(hackid)";

const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);

function directoryRow(row: any): PublicMember {
  const pub = one<any>(row.public_profiles);
  return {
    username: row.username,
    display_name: row.display_name,
    avatar_url: pub.show_avatar ? row.avatar_url : null,
    country: pub.show_country ? row.country : null,
    bio: pub.show_bio ? row.bio : null,
    skills: pub.show_skills ? row.skills : [],
    interests: pub.show_interests ? row.interests : [],
    verification: (one<any>(row.verification_records)?.verification_status ?? "not_verified") as VerificationDisplay,
    hackid: one<any>(row.memberships)?.hackid ?? ""
  };
}

/** Members who are public AND opted in to the directory. Every directory query starts here. */
function directoryQuery(withCount = false) {
  return db()
    .from("profiles")
    .select(DIRECTORY_SELECT, withCount ? { count: "exact" } : undefined)
    .eq("public_profiles.is_public", true)
    .eq("public_profiles.show_in_directory", true);
}

export async function listPublicMembers(q: { q?: string; country?: string; skill?: string; interest?: string; page: number }) {
  const pageSize = 24;
  let query = directoryQuery(true);
  if (q.q) {
    const term = cleanTerm(q.q);
    if (term) {
      const clauses = [`display_name.ilike.%${term}%`, `username.ilike.%${term}%`];
      const frag = hackIdFragment(q.q);
      if (frag) {
        // HackID lives on memberships; resolve matching profile ids, then filter the (already
        // public + listed) directory query by them, so unlisted members can't be found this way.
        const { data: hits } = await db().from("memberships").select("profile_id").ilike("hackid", `%${frag}%`).limit(50);
        const ids = (hits ?? []).map((h: any) => h.profile_id as string);
        if (ids.length) clauses.push(`id.in.(${ids.join(",")})`);
      }
      query = query.or(clauses.join(","));
    }
  }
  if (q.country) query = query.eq("country", q.country).eq("public_profiles.show_country", true);
  if (q.skill) query = query.contains("skills", [q.skill]).eq("public_profiles.show_skills", true);
  if (q.interest) query = query.contains("interests", [q.interest]).eq("public_profiles.show_interests", true);
  const from = (q.page - 1) * pageSize;
  const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, from + pageSize - 1);
  if (error) throw new Error(error.message);
  return { members: (data ?? []).map(directoryRow), total: count ?? 0, pageSize };
}

/** Admin-curated members, newest feature first. Only returns members who are still public and listed. */
export async function listFeaturedMembers(limit = 6): Promise<PublicMember[]> {
  const { data: picks } = await db()
    .from("public_profiles")
    .select("profile_id")
    .eq("is_public", true)
    .eq("show_in_directory", true)
    .not("featured_at", "is", null)
    .order("featured_at", { ascending: false })
    .limit(limit);
  const ids = (picks ?? []).map((p: any) => p.profile_id as string);
  if (!ids.length) return [];
  const { data, error } = await directoryQuery().in("id", ids);
  if (error) throw new Error(error.message);
  const byId = new Map((data ?? []).map((r: any) => [r.id as string, directoryRow(r)]));
  return ids.map((id) => byId.get(id)).filter(Boolean) as PublicMember[];
}

export async function listRecentMembers(limit = 6): Promise<PublicMember[]> {
  const { data, error } = await directoryQuery().order("created_at", { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map(directoryRow);
}

export async function getPublicProfile(username: string) {
  const { data: pub } = await db().from("public_profiles").select("*").eq("username", username).eq("is_public", true).maybeSingle();
  if (!pub) return null;
  const base = await toPublicMember(pub.profile_id, pub);
  const [{ data: profile }, { data: projects }, { data: card }, { data: membership }, { data: rec }, badges] = await Promise.all([
    db().from("profiles").select("social_links, slack_id, cover_url").eq("id", pub.profile_id).single(),
    pub.show_projects
      ? db().from("projects").select("id, title, description, url, image_url").eq("profile_id", pub.profile_id).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
    db().from("card_customizations").select("*").eq("profile_id", pub.profile_id).single(),
    db().from("memberships").select("member_since").eq("profile_id", pub.profile_id).single(),
    db().from("verification_records").select("verification_token_enc").eq("profile_id", pub.profile_id).single(),
    pub.show_badges ? getMemberBadges(pub.profile_id) : Promise.resolve([])
  ]);
  const qr = await makeQr(tokenFromEnc(rec!.verification_token_enc));
  return {
    ...base,
    profileId: pub.profile_id as string,
    slack_id: pub.show_slack ? (profile!.slack_id as string | null) : null,
    social_links: (profile!.social_links ?? {}) as Record<string, string>,
    cover_url: (profile!.cover_url ?? null) as string | null,
    badges: badges.map((b) => ({ id: b.id, name: b.badge.name, description: b.badge.description, icon: b.badge.icon, color: b.badge.color, source: b.source, issued_at: b.issued_at })),
    projects: (projects ?? []) as { id: string; title: string; description: string | null; url: string | null; image_url: string | null }[],
    card: {
      displayName: base.display_name,
      username: base.username,
      hackid: base.hackid,
      country: base.country,
      memberSince: membership!.member_since as string,
      avatarUrl: base.avatar_url,
      verification: base.verification,
      qrDataUrl: qr,
      settings: {
        template: card!.template,
        theme: card!.theme,
        accent_color: card!.accent_color,
        layout: card!.layout,
        visibility_settings: card!.visibility_settings
      }
    } as CardData
  };
}
