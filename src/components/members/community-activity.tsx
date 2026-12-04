import Link from "next/link";
import { Award, FolderGit2 } from "lucide-react";
import { BadgeIcon } from "@/components/badges/badge-chip";
import type { FeedBadge, FeedProject } from "@/lib/community";
import { formatDate, initials } from "@/lib/utils";

function Avatar({ m }: { m: { display_name: string; avatar_url: string | null } }) {
  return m.avatar_url ? (
    <img src={m.avatar_url} alt="" loading="lazy" className="h-9 w-9 rounded-xl object-cover" />
  ) : (
    <div className="grid h-9 w-9 place-items-center rounded-xl bg-raised text-xs font-bold text-sub">{initials(m.display_name)}</div>
  );
}

export function Highlights({ h }: { h: { listedMembers: number; verifiedMembers: number; badgesEarned: number } }) {
  const items = [
    { label: "Builders in the directory", value: h.listedMembers },
    { label: "Verified members", value: h.verifiedMembers },
    { label: "Badges earned", value: h.badgesEarned }
  ];
  return (
    <dl className="mt-7 grid grid-cols-3 gap-3">
      {items.map((i) => (
        <div key={i.label} className="rounded-card bg-surface p-4 text-center shadow-card sm:p-5">
          <dd className="text-2xl font-bold tracking-tight sm:text-3xl">{i.value.toLocaleString("en-US")}</dd>
          <dt className="mt-0.5 text-xs text-sub sm:text-sm">{i.label}</dt>
        </div>
      ))}
    </dl>
  );
}

export function CommunityActivity({ projects, badges }: { projects: FeedProject[]; badges: FeedBadge[] }) {
  if (!projects.length && !badges.length) return null;
  return (
    <section className="mt-10 grid gap-8 lg:grid-cols-[1.4fr_1fr]" aria-labelledby="activity-heading">
      <h2 id="activity-heading" className="sr-only">Community activity</h2>
      {projects.length > 0 && (
        <div>
          <h3 className="flex items-center gap-2 text-2xl font-bold tracking-tight"><FolderGit2 size={20} className="text-red" aria-hidden /> New projects</h3>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {projects.map((p) => (
              <li key={p.id} className="overflow-hidden rounded-card bg-surface shadow-card">
                <Link href={`/u/${p.member.username}`} className="block h-full focus-visible:outline-red">
                  {p.image_url && <img src={p.image_url} alt="" loading="lazy" className="aspect-video w-full object-cover" />}
                  <div className="p-5">
                    <div className="font-semibold">{p.title}</div>
                    {p.description && <p className="mt-0.5 line-clamp-2 text-sm text-sub">{p.description}</p>}
                    <div className="mt-3 flex items-center gap-2.5 text-sm"><Avatar m={p.member} /> <span className="min-w-0 truncate">{p.member.display_name}</span></div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {badges.length > 0 && (
        <div>
          <h3 className="flex items-center gap-2 text-2xl font-bold tracking-tight"><Award size={20} className="text-red" aria-hidden /> Newly earned</h3>
          <ul className="mt-4 space-y-3">
            {badges.map((b) => (
              <li key={b.id}>
                <Link href={`/u/${b.member.username}`} className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-card focus-visible:outline-red">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `${b.badge.color}22`, color: b.badge.color }}><BadgeIcon name={b.badge.icon} size={18} /></span>
                  <div className="min-w-0 text-sm">
                    <div className="truncate font-semibold">{b.badge.name}</div>
                    <div className="truncate text-sub">{b.member.display_name} · {formatDate(b.issued_at)}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
