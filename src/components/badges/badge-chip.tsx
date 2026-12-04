import { Award, CalendarCheck, GitBranch, GraduationCap, Hammer, HeartHandshake, Rocket, ShieldCheck, UserCheck } from "lucide-react";
import { formatDate } from "@/lib/utils";

const icons = {
  award: Award,
  rocket: Rocket,
  "calendar-check": CalendarCheck,
  "heart-handshake": HeartHandshake,
  hammer: Hammer,
  "git-branch": GitBranch,
  "graduation-cap": GraduationCap
} as const;

export function BadgeIcon({ name, size = 22 }: { name: string; size?: number }) {
  const Icon = icons[name as keyof typeof icons] ?? Award;
  return <Icon size={size} aria-hidden />;
}

export interface BadgeView {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  source: "manual" | "verified";
  issued_at: string;
}

export function SourceLabel({ source }: { source: "manual" | "verified" }) {
  const Icon = source === "verified" ? ShieldCheck : UserCheck;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-sub">
      <Icon size={13} aria-hidden /> {source === "verified" ? "Verified automatically" : "Awarded by the HackID team"}
    </span>
  );
}

export function BadgeCard({ b }: { b: BadgeView }) {
  return (
    <div className="flex items-start gap-4 rounded-card bg-surface p-5 shadow-card">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${b.color}22`, color: b.color }}>
        <BadgeIcon name={b.icon} />
      </span>
      <div className="min-w-0">
        <h3 className="font-semibold">{b.name}</h3>
        <p className="text-sm text-sub">{b.description}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <SourceLabel source={b.source} />
          <span className="text-xs text-sub">Issued {formatDate(b.issued_at)}</span>
        </div>
      </div>
    </div>
  );
}
