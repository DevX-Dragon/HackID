"use client";
import { useCallback, useEffect, useState } from "react";
import { Loader2, ShieldCheck, UserCheck } from "lucide-react";
import { BadgeIcon } from "@/components/badges/badge-chip";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/panel";
import { formatDate } from "@/lib/utils";

async function send(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export function MemberBadges({ memberId }: { memberId: string }) {
  const [state, setState] = useState<any>(null);
  const [badgeId, setBadgeId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/members/${memberId}/badges`);
    if (!res.ok) return setError("Couldn't load badges");
    const d = await res.json();
    setState(d);
    setBadgeId((cur) => cur || d.definitions.find((x: any) => x.kind === "manual" && x.active)?.id || "");
  }, [memberId]);
  useEffect(() => { load(); }, [load]);

  async function act(url: string, body: unknown) {
    setBusy(true);
    const r = await send(url, body);
    setBusy(false);
    setError(r.ok ? null : r.data.error ?? "Action failed");
    if (r.ok) setNote("");
    await load();
  }

  if (!state) return <div className="py-3 text-sm text-sub">{error ?? "Loading badges…"}</div>;
  const manual = state.definitions.filter((d: any) => d.kind === "manual" && d.active);
  return (
    <div className="space-y-4 rounded-ctl bg-bg p-4 md:col-span-3">
      {error && <Notice tone="error" title={error} />}
      <ul className="space-y-2">
        {state.awards.length === 0 && <li className="text-sm text-sub">No badges yet.</li>}
        {state.awards.map((a: any) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className={`flex items-center gap-2 ${a.revoked_at ? "text-sub line-through" : ""}`}>
              <span style={{ color: a.badge.color }}><BadgeIcon name={a.badge.icon} size={16} /></span>
              <span className="font-semibold">{a.badge.name}</span>
              <span className="inline-flex items-center gap-1 text-xs text-sub">
                {a.source === "verified" ? <ShieldCheck size={12} aria-hidden /> : <UserCheck size={12} aria-hidden />} {a.source === "verified" ? "verified" : "manual"} · {formatDate(a.issued_at)}
              </span>
              {a.note && <span className="text-xs text-sub">“{a.note}”</span>}
            </span>
            {a.revoked_at ? (
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => act(`/api/admin/badge-awards/${a.id}`, { action: "restore" })}>Restore</Button>
            ) : (
              <Button size="sm" variant="danger" disabled={busy} onClick={() => { const reason = prompt("Reason for revoking (optional)") ; if (reason !== null) act(`/api/admin/badge-awards/${a.id}`, { action: "revoke", reason: reason || null }); }}>Revoke</Button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm font-semibold">Award badge
          <select value={badgeId} onChange={(e) => setBadgeId(e.target.value)} className="mt-1 block h-10 rounded-ctl border border-line bg-surface px-3 font-normal">
            {manual.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className="min-w-[12rem] flex-1 text-sm font-semibold">Note (admin-only)
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className="mt-1 block h-10 w-full rounded-ctl border border-line bg-surface px-3 font-normal" />
        </label>
        <Button size="sm" disabled={busy || !badgeId} onClick={() => act(`/api/admin/members/${memberId}/badges`, { badge_id: badgeId, note: note || null })}>
          {busy && <Loader2 className="animate-spin" size={15} />} Award
        </Button>
      </div>
      {state.history.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">Achievement history</summary>
          <ul className="mt-2 space-y-1 text-sub">
            {state.history.map((h: any) => (
              <li key={h.id}>{formatDate(h.at)} — {h.action} <span className="text-ink">{h.badge}</span> ({h.source}{h.actor ? `, by @${h.actor}` : ""}){h.note ? ` — ${h.note}` : ""}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function BadgesTab() {
  const [badges, setBadges] = useState<any[] | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const res = await fetch("/api/admin/badges");
    if (res.ok) setBadges((await res.json()).badges);
    else setMsg({ tone: "error", text: "Couldn't load badges" });
  }, []);
  useEffect(() => { load(); }, [load]);

  async function sweep() {
    setBusy(true);
    const r = await send("/api/admin/badges/sweep", {});
    setBusy(false);
    setMsg(r.ok ? { tone: "ok", text: r.data.awarded ? `Awarded ${r.data.awarded} new verified badge(s)` : "No new verified badges to award" } : { tone: "error", text: r.data.error ?? "Sweep failed" });
    await load();
  }

  return (
    <Panel className="space-y-4 !p-4 sm:!p-6">
      {msg && <Notice tone={msg.tone} title={msg.text} />}
      <ul className="divide-y divide-line">
        {badges?.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `${b.color}22`, color: b.color }}><BadgeIcon name={b.icon} size={18} /></span>
              <div className="min-w-0">
                <div className="font-semibold">{b.name} {!b.active && <span className="text-xs font-normal text-sub">(inactive)</span>}</div>
                <div className="text-sm text-sub">{b.kind === "verified" ? `Verified automatically (${b.auto_rule})` : "Awarded manually by admins"} · {b.awarded} earned</div>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="space-y-2 border-t border-line pt-4">
        <p className="text-sm text-sub">Verified badges are also awarded when a member signs in. Run a sweep to award them to everyone who already qualifies. Revoked badges are never re-awarded.</p>
        <Button size="sm" variant="secondary" disabled={busy} onClick={sweep}>{busy && <Loader2 className="animate-spin" size={15} />} Run verified-badge sweep</Button>
      </div>
    </Panel>
  );
}

export function AuditTab() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { fetch("/api/admin/audit").then((r) => (r.ok ? r.json() : null)).then((d) => setRows(d?.entries ?? [])); }, []);
  if (!rows) return <Panel>Loading…</Panel>;
  return (
    <Panel className="!p-4 sm:!p-6">
      {rows.length === 0 && <p className="py-6 text-center text-sub">No audited actions yet.</p>}
      <ul className="divide-y divide-line text-sm">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap justify-between gap-2 py-3">
            <span><span className="font-semibold">{r.action}</span> <span className="text-sub">by {r.actor_username ? `@${r.actor_username}` : "a deleted account"}</span>{r.detail && Object.keys(r.detail).length > 0 && <span className="text-sub"> · {Object.entries(r.detail).map(([k, v]) => `${k}: ${v}`).join(", ")}</span>}</span>
            <span className="text-sub">{formatDate(r.created_at)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
