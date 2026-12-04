import { getMemberBadges } from "@/lib/badges";
import { getOverview } from "@/lib/members";
import { requirePageSession } from "@/lib/page-auth";
import { appUrl } from "@/lib/env";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Profile" };

export default async function SettingsPage() {
  const s = await requirePageSession();
  const [o, badges] = await Promise.all([getOverview(s.profileId), getMemberBadges(s.profileId)]);
  return (
    <SettingsForm
      appUrl={appUrl()}
      slackId={o.profile.slack_id}
      hackid={o.membership.hackid}
      initial={{
        display_name: o.profile.display_name,
        username: o.profile.username,
        bio: o.profile.bio ?? "",
        country: o.profile.country ?? "",
        skills: (o.profile.skills as string[]).join(", "),
        interests: (o.profile.interests as string[]).join(", "),
        github: o.profile.social_links?.github ?? "",
        website: o.profile.social_links?.website ?? "",
        twitter: o.profile.social_links?.twitter ?? "",
        mastodon: o.profile.social_links?.mastodon ?? ""
      }}
      coverUrl={o.profile.cover_url ?? null}
      badges={badges.map((b) => ({ id: b.id, name: b.badge.name, description: b.badge.description, icon: b.badge.icon, color: b.badge.color, source: b.source, issued_at: b.issued_at }))}
      pub={o.pub}
      projects={o.projects as any}
    />
  );
}
