import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Github, Globe, Link2, MapPin } from "lucide-react";
import { BadgeCard } from "@/components/badges/badge-chip";
import { CardFrame } from "@/components/card/card-frame";
import { IdCard } from "@/components/card/id-card";
import { VerificationBadge } from "@/components/card/verification-badge";
import { SiteFooter, SiteHeader } from "@/components/site/header";
import { countryFlag, countryName } from "@/lib/countries";
import { getPublicProfile } from "@/lib/members";
import { isConfigured } from "@/lib/env";
import { usernameSchema } from "@/lib/schemas";
import { initials } from "@/lib/utils";
import { ReportButton } from "./report-button";

export const dynamic = "force-dynamic";

async function load(raw: string) {
  if (!isConfigured()) return null;
  const u = usernameSchema.safeParse(raw);
  return u.success ? getPublicProfile(u.data) : null;
}

export async function generateMetadata({ params }: { params: { username: string } }): Promise<Metadata> {
  const p = await load(params.username).catch(() => null);
  return p ? { title: p.display_name, description: p.bio ?? `${p.display_name} on HackID` } : { title: "Profile" };
}

function safeHref(v?: string) {
  return v && /^https?:\/\//i.test(v) ? v : null;
}

export default async function PublicProfile({ params }: { params: { username: string } }) {
  const p = await load(params.username);
  if (!p) notFound();
  const links = [
    p.social_links.github && { href: `https://github.com/${p.social_links.github}`, label: p.social_links.github, Icon: Github },
    safeHref(p.social_links.website) && { href: p.social_links.website!, label: p.social_links.website!.replace(/^https?:\/\//, ""), Icon: Globe },
    p.social_links.twitter && { href: `https://x.com/${p.social_links.twitter}`, label: `@${p.social_links.twitter}`, Icon: Link2 },
    safeHref(p.social_links.mastodon) && { href: p.social_links.mastodon!, label: "Mastodon", Icon: Link2 }
  ].filter(Boolean) as { href: string; label: string; Icon: typeof Globe }[];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-5 pb-10 pt-4">
        {p.cover_url && (
          <img src={p.cover_url} alt="" className="mb-8 aspect-[3/1] w-full rounded-card object-cover shadow-card" />
        )}
        <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
          <section>
            <div className="flex items-center gap-5">
              {p.avatar_url ? (
                <img src={p.avatar_url} alt="" className="h-24 w-24 rounded-3xl object-cover" />
              ) : (
                <div className="grid h-24 w-24 place-items-center rounded-3xl bg-raised text-3xl font-bold text-sub">{initials(p.display_name)}</div>
              )}
              <div className="min-w-0">
                <h1 className="break-words text-3xl font-bold tracking-tight">{p.display_name}</h1>
                <p className="text-sub">@{p.username}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <VerificationBadge status={p.verification} />
              <span className="font-mono text-sm font-semibold">{p.hackid}</span>
              {p.country && (
                <span className="inline-flex items-center gap-1.5 text-sm text-sub">
                  <MapPin size={15} aria-hidden /> {countryFlag(p.country)} {countryName(p.country)}
                </span>
              )}
            </div>
            {p.bio && <p className="mt-6 max-w-prose text-lg">{p.bio}</p>}
            {p.slack_id && <p className="mt-4 text-sm text-sub">Slack ID: <span className="font-mono text-ink">{p.slack_id}</span></p>}

            {p.skills.length > 0 && (
              <div className="mt-7">
                <h2 className="font-semibold">Skills</h2>
                <ul className="mt-2 flex flex-wrap gap-2">{p.skills.map((s) => <li key={s} className="rounded-full bg-raised px-3 py-1 text-sm">{s}</li>)}</ul>
              </div>
            )}
            {p.interests.length > 0 && (
              <div className="mt-6">
                <h2 className="font-semibold">Interests</h2>
                <ul className="mt-2 flex flex-wrap gap-2">{p.interests.map((s) => <li key={s} className="rounded-full border border-line px-3 py-1 text-sm">{s}</li>)}</ul>
              </div>
            )}
            {links.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-4">
                {links.map((l) => (
                  <li key={l.href}>
                    <a href={l.href} rel="noopener noreferrer nofollow ugc" className="inline-flex items-center gap-2 font-medium text-red"><l.Icon size={16} aria-hidden /> {l.label}</a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <CardFrame vertical={p.card.settings.layout === "vertical"} className="drop-shadow-[0_30px_40px_rgba(31,45,61,0.25)]">
              <IdCard data={p.card} />
            </CardFrame>
            <p className="mt-4 text-sm text-sub">Scan the QR code to see this member&apos;s live verification status.</p>
          </section>
        </div>

        {p.badges.length > 0 && (
          <section className="mt-14" aria-labelledby="badges-heading">
            <h2 id="badges-heading" className="text-2xl font-bold tracking-tight">Badges</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {p.badges.map((b) => <li key={b.id}><BadgeCard b={b} /></li>)}
            </ul>
          </section>
        )}

        {p.projects.length > 0 && (
          <section className="mt-14">
            <h2 className="text-2xl font-bold tracking-tight">Projects</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {p.projects.map((x) => (
                <li key={x.id} className="overflow-hidden rounded-card bg-surface shadow-card">
                  {x.image_url && <img src={x.image_url} alt="" loading="lazy" className="aspect-video w-full object-cover" />}
                  <div className="p-6">
                  <h3 className="text-lg font-semibold">{x.title}</h3>
                  {x.description && <p className="mt-1 text-sub">{x.description}</p>}
                  {safeHref(x.url ?? undefined) && <a href={x.url!} rel="noopener noreferrer nofollow ugc" className="mt-3 inline-block break-all text-sm font-semibold text-red">{x.url!.replace(/^https?:\/\//, "")}</a>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="mt-12"><ReportButton username={p.username} /></div>
      </main>
      <SiteFooter />
    </>
  );
}
