"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Award, CalendarDays, Eye, EyeOff, Search, Sparkles } from "lucide-react";
import { VerificationBadge } from "@/components/card/verification-badge";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/panel";
import { formatDate } from "@/lib/utils";
import { providerLabels } from "@/lib/labels";
import { AuditTab, BadgesTab, MemberBadges } from "./admin-extras";
import type { VerificationDisplay } from "@/types";

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

export function AdminConsole({ role }: { role: "moderator" | "admin" }) {
  const [tab, setTab] = useState<"members" | "reports" | "badges" | "audit">("members");
  const [openBadges, setOpenBadges] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [data, setData] = useState<any>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [m, r] = await Promise.all([fetch(`/api/admin/members?q=${encodeURIComponent(q)}`), fetch("/api/admin/reports")]);
    if (!m.ok) return setError("Couldn't load members");
    setData(await m.json());
    if (r.ok) setReports((await r.json()).reports);
  }, [q]);

  useEffect(() => {
    load();
  }, [load]);

  async function post(url: string, body: unknown, method = "POST") {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "Action failed");
    else setError(null);
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin</h1>
          <p className="text-sub">Signed in as {role}. Provider verification status is read-only here.</p>
        </div>
        <Link href="/dashboard" className="text-sm font-semibold text-red">Back to dashboard</Link>
      </div>

      {data && (
        <div className="grid grid-cols-2 gap-4">
          <Panel className="!p-5"><div className="text-sm text-sub">Members</div><div className="text-3xl font-bold">{data.totals.members}</div></Panel>
          <Panel className="!p-5"><div className="text-sm text-sub">Open reports</div><div className="text-3xl font-bold">{data.totals.openReports}</div></Panel>
        </div>
      )}
      {error && <Notice tone="error" title={error} />}

      <div className="inline-flex rounded-full bg-raised p-1" role="tablist">
        {((role === "admin" ? ["members", "reports", "badges", "audit"] : ["members", "reports"]) as ("members" | "reports" | "badges" | "audit")[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full px-5 py-1.5 text-sm font-semibold capitalize ${tab === t ? "bg-surface shadow" : "text-sub"}`}>{t}</button>
        ))}
      </div>

      {tab === "members" && (
        <Panel className="!p-4 sm:!p-6">
          <label className="relative block">
            <span className="sr-only">Search members</span>
            <Search size={18} className="absolute left-4 top-3.5 text-sub" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, username, Slack ID or email" className="h-11 w-full rounded-ctl border border-line bg-bg pl-11 pr-4" />
          </label>
          <div className="mt-4 divide-y divide-line">
            {data?.members.map((m: any) => {
              const mem = one<any>(m.memberships);
              const rec = one<any>(m.verification_records);
              const pub = one<any>(m.public_profiles);
              return (
                <div key={m.id} className="grid gap-3 py-4 md:grid-cols-[1.4fr_1.2fr_auto] md:items-center">
                  <div className="min-w-0">
                    <div className="font-semibold">{m.display_name} <span className="font-normal text-sub">@{m.username}</span></div>
                    <div className="truncate text-sm text-sub">{m.email ?? "no email"} · Slack {m.slack_id ?? "not linked"}</div>
                    <div className="font-mono text-xs text-sub">{mem?.hackid} · joined {formatDate(m.created_at)}</div>
                  </div>
                  <div className="space-y-1 text-sm">
                    <VerificationBadge status={(rec?.verification_status ?? "not_verified") as VerificationDisplay} size="sm" />
                    <div className="text-sub">Hack Club: {mem ? providerLabels[mem.provider_verification_status as keyof typeof providerLabels] : "—"}</div>
                    <div className="text-sub">Synced {formatDate(mem?.last_synced_at)}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => post(`/api/admin/members/${m.id}/visibility`, { is_public: !pub?.is_public })}>
                      {pub?.is_public ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />} {pub?.is_public ? "Hide" : "Unhide"}
                    </Button>
                    {role === "admin" && (
                      <Button size="sm" variant="secondary" onClick={() => post(`/api/admin/members/${m.id}/organizer`, { organizer: !(Array.isArray(m.event_organizers) ? m.event_organizers.length : m.event_organizers) })}>
                        <CalendarDays size={15} aria-hidden /> {(Array.isArray(m.event_organizers) ? m.event_organizers.length : m.event_organizers) ? "Remove organizer" : "Make organizer"}
                      </Button>
                    )}
                    {role === "admin" && (
                      <Button size="sm" variant="secondary" onClick={() => setOpenBadges(openBadges === m.id ? null : m.id)} aria-expanded={openBadges === m.id}>
                        <Award size={15} aria-hidden /> Badges
                      </Button>
                    )}
                    {role === "admin" && (pub?.featured_at || (pub?.is_public && pub?.show_in_directory && rec?.verification_status !== "revoked")) && (
                      <Button size="sm" variant="secondary" onClick={() => post(`/api/admin/members/${m.id}/featured`, { featured: !pub?.featured_at })}>
                        <Sparkles size={15} aria-hidden /> {pub?.featured_at ? "Unfeature" : "Feature"}
                      </Button>
                    )}
                    {role === "admin" && (
                      rec?.verification_status === "revoked" ? (
                        <Button size="sm" variant="secondary" onClick={() => post(`/api/admin/members/${m.id}/verification`, { action: "restore" })}>Restore HackID</Button>
                      ) : (
                        <Button size="sm" variant="danger" onClick={() => confirm(`Revoke ${m.display_name}'s HackID?`) && post(`/api/admin/members/${m.id}/verification`, { action: "revoke" })}>Revoke HackID</Button>
                      )
                    )}
                  </div>
                  {role === "admin" && openBadges === m.id && <MemberBadges memberId={m.id} />}
                </div>
              );
            })}
            {data?.members.length === 0 && <p className="py-6 text-center text-sub">No members match.</p>}
          </div>
        </Panel>
      )}

      {tab === "badges" && role === "admin" && <BadgesTab />}
      {tab === "audit" && role === "admin" && <AuditTab />}

      {tab === "reports" && (
        <Panel className="!p-4 sm:!p-6">
          {reports.length === 0 && <p className="py-6 text-center text-sub">No reports.</p>}
          <div className="divide-y divide-line">
            {reports.map((r) => {
              const reported = one<any>(r.reported);
              const reporter = one<any>(r.reporter);
              return (
                <div key={r.id} className="space-y-2 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold">{reported?.display_name} <span className="font-normal text-sub">@{reported?.username}</span></div>
                    <select value={r.status} onChange={(e) => post(`/api/admin/reports/${r.id}`, { status: e.target.value }, "PATCH")} aria-label="Report status" className="h-9 rounded-full border border-line bg-bg px-3 text-sm">
                      {["open", "reviewing", "resolved", "dismissed"].map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <p>{r.reason}</p>
                  <p className="text-xs text-sub">Reported by {reporter ? `@${reporter.username}` : "a deleted account"} on {formatDate(r.created_at)}</p>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {data && (
        <Panel>
          <h2 className="text-lg font-semibold">Platform activity</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {data.activity.map((a: any, i: number) => (
              <li key={i} className="flex justify-between gap-3"><span>{a.kind.replace(/_/g, " ")}</span><span className="text-sub">{formatDate(a.created_at)}</span></li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
