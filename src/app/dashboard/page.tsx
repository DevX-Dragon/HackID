import Link from "next/link";
import { ExternalLink, Palette, RefreshCw } from "lucide-react";
import { CardFrame } from "@/components/card/card-frame";
import { IdCard } from "@/components/card/id-card";
import { VerificationBadge } from "@/components/card/verification-badge";
import { linkButtonClass } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/panel";
import { appUrl } from "@/lib/env";
import { getCardData, getOverview, profileCompletion } from "@/lib/members";
import { requirePageSession } from "@/lib/page-auth";
import { providerLabels } from "@/lib/verification";
import { formatDate } from "@/lib/utils";
import type { ProviderStatus } from "@/lib/hca";
import { RefreshButton } from "./refresh-button";

export const metadata = { title: "Dashboard" };

const notices: Record<string, { tone: "ok" | "warn"; title: string; body: string }> = {
  welcome: { tone: "ok", title: "Your HackID is ready", body: "Your card is private until you make your profile public in Profile settings." },
  slack_missing: { tone: "warn", title: "Hack Club Auth didn't send a Slack ID", body: "Link your Slack account in Hack Club Auth, then sign in again. HackID never lets you type a Slack ID by hand." },
  slack_conflict: { tone: "warn", title: "That Slack ID is attached to another HackID", body: "Each Slack account can only be linked once. Contact an admin if you think this is a mistake." }
};

const activityLabels: Record<string, string> = {
  account_created: "Created your HackID",
  signed_in: "Signed in",
  profile_updated: "Updated your profile",
  card_updated: "Updated your card design",
  avatar_updated: "Changed your photo",
  verification_refreshed: "Refreshed verification status"
};

export default async function Dashboard({ searchParams }: { searchParams: { notice?: string } }) {
  const s = await requirePageSession();
  const [o, card] = await Promise.all([getOverview(s.profileId), getCardData(s.profileId)]);
  const completion = profileCompletion(o);
  const notice = searchParams.notice ? notices[searchParams.notice] : null;
  const publicUrl = `${appUrl()}/u/${o.profile.username}`;
  const provider = o.membership.provider_verification_status as ProviderStatus;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Hi, {o.profile.first_name || o.profile.display_name}</h1>
        <p className="mt-1 text-sub">This is your HackID.</p>
      </div>

      {notice && <Notice tone={notice.tone} title={notice.title}>{notice.body}</Notice>}
      {!o.profile.slack_id && !notice && (
        <Notice tone="warn" title="No Slack account linked">Link Slack in Hack Club Auth and sign in again. HackID only uses the Slack ID Hack Club provides.</Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div>
          <CardFrame vertical={card.settings.layout === "vertical"} className="mx-auto max-w-[560px] xl:max-w-none">
            <IdCard data={card} />
          </CardFrame>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/dashboard/id" className={linkButtonClass("primary")}>Open my ID</Link>
            <Link href="/dashboard/customize" className={linkButtonClass("secondary")}>
              <Palette size={18} aria-hidden /> Customize
            </Link>
          </div>
        </div>

        <div className="space-y-6">
          <Panel>
            <h2 className="text-lg font-semibold">Hack Club verification</h2>
            <div className="mt-3 flex items-center justify-between gap-3">
              <VerificationBadge status={o.record.verification_status} />
              <RefreshButton />
            </div>
            <p className="mt-3 text-sm text-sub">
              Hack Club says: {providerLabels[provider]}. Last synced {formatDate(o.membership.last_synced_at)}.
            </p>
          </Panel>

          <Panel>
            <h2 className="text-lg font-semibold">Slack</h2>
            {o.profile.slack_id ? (
              <p className="mt-2 text-sub">Linked as <span className="font-mono text-ink">{o.profile.slack_id}</span>. This is the account link from Hack Club Auth, not a live membership check.</p>
            ) : (
              <p className="mt-2 text-sub">Not linked.</p>
            )}
          </Panel>

          <Panel>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold">Profile completion</h2>
              <span className="font-bold">{completion}%</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-red" style={{ width: `${completion}%` }} />
            </div>
            <Link href="/dashboard/settings" className="mt-3 inline-block text-sm font-semibold text-red">Finish your profile</Link>
          </Panel>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel>
          <h2 className="text-lg font-semibold">Public profile</h2>
          {o.pub.is_public ? (
            <a href={publicUrl} className="mt-2 inline-flex items-center gap-2 break-all font-medium text-red">
              {publicUrl} <ExternalLink size={16} aria-hidden />
            </a>
          ) : (
            <p className="mt-2 text-sub">Your profile is private. Turn it on in Profile settings to get a shareable link.</p>
          )}
        </Panel>
        <Panel>
          <h2 className="text-lg font-semibold">Recent activity</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {o.activity.map((a: any, i: number) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{activityLabels[a.kind] ?? a.kind}</span>
                <span className="shrink-0 text-sub">{formatDate(a.created_at)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
