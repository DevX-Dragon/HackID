import Link from "next/link";
import { VerificationBadge } from "@/components/card/verification-badge";
import { countryFlag, countryName } from "@/lib/countries";
import type { PublicMember } from "@/lib/members";
import { cn, initials } from "@/lib/utils";

export function MemberCard({ m, featured }: { m: PublicMember; featured?: boolean }) {
  return (
    <Link
      href={`/u/${m.username}`}
      className={cn(
        "block h-full rounded-card bg-surface p-6 shadow-card transition-transform hover:-translate-y-0.5 focus-visible:outline-red",
        featured && "ring-1 ring-red/30"
      )}
    >
      <div className="flex items-center gap-4">
        {m.avatar_url ? (
          <img src={m.avatar_url} alt="" loading="lazy" className="h-16 w-16 rounded-2xl object-cover" />
        ) : (
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-raised text-xl font-bold text-sub">{initials(m.display_name)}</div>
        )}
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold">{m.display_name}</div>
          <div className="truncate text-sm text-sub">
            @{m.username}
            {m.country ? ` · ${countryFlag(m.country)} ${countryName(m.country)}` : ""}
          </div>
          {m.hackid && <div className="truncate font-mono text-xs text-sub">{m.hackid}</div>}
        </div>
      </div>
      {m.bio && <p className="mt-4 line-clamp-2 text-sm">{m.bio}</p>}
      {m.skills.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {m.skills.slice(0, 4).map((s) => (
            <li key={s} className="rounded-full bg-raised px-2.5 py-0.5 text-xs">{s}</li>
          ))}
        </ul>
      )}
      <div className="mt-4"><VerificationBadge status={m.verification} size="sm" /></div>
    </Link>
  );
}
