"use client";
import { useState } from "react";
import Link from "next/link";
import { Download, Loader2, ScanLine, Trash2 } from "lucide-react";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Notice, Panel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";
import type { EventRow } from "@/lib/events";

interface Row { profile_id: string; checked_in_at: string; method: "qr" | "manual"; display_name: string; username: string; hackid: string; checked_in_by: string | null }
interface Stats { total: number; qr: number; manual: number; first_at: string | null; last_at: string | null }

const toLocalInput = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fmt = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export function EventManager({ event: initialEvent, initial }: { event: EventRow; initial: { rows: Row[]; stats: Stats } }) {
  const [event, setEvent] = useState(initialEvent);
  const [form, setForm] = useState({ title: event.title, location: event.location ?? "", description: event.description ?? "", starts: toLocalInput(event.starts_at), ends: toLocalInput(event.ends_at) });
  const [data, setData] = useState(initial);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function patch(body: Record<string, unknown>, okText = "Saved") {
    setBusy(true);
    const res = await fetch(`/api/events/${event.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg({ tone: "error", text: out.issues?.[0]?.message ?? out.error ?? "Couldn't save" });
    setEvent(out.event);
    setMsg({ tone: "ok", text: okText });
  }

  async function refresh() {
    const res = await fetch(`/api/events/${event.id}/attendance`);
    if (res.ok) setData(await res.json());
  }

  async function remove(r: Row) {
    if (!confirm(`Remove ${r.display_name}'s check-in?`)) return;
    const res = await fetch(`/api/events/${event.id}/attendance/${r.profile_id}`, { method: "DELETE" });
    if (!res.ok) return setMsg({ tone: "error", text: "Couldn't remove check-in" });
    await refresh();
  }

  const q = filter.trim().toLowerCase();
  const rows = q ? data.rows.filter((r) => `${r.display_name} ${r.username} ${r.hackid}`.toLowerCase().includes(q)) : data.rows;
  const stat = (label: string, value: string | number) => (
    <div className="rounded-card bg-surface p-4 text-center shadow-card"><dd className="text-2xl font-bold tracking-tight">{value}</dd><dt className="text-xs text-sub">{label}</dt></div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/dashboard/events" className="text-sm font-semibold text-red">← All events</Link>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{event.title}</h1>
          <p className="text-sub">{fmt(event.starts_at)}{event.location ? ` · ${event.location}` : ""}</p>
        </div>
        <Link href={`/dashboard/events/${event.id}/scan`} className={linkButtonClass("primary")}><ScanLine size={18} aria-hidden /> Open scanner</Link>
      </div>

      {msg && <Notice tone={msg.tone} title={msg.text} />}

      <Panel className="space-y-4">
        <h2 className="text-lg font-semibold">Check-in status</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Check-in status">
          {(["draft", "open", "closed"] as const).map((s) => (
            <Button key={s} size="sm" variant={event.status === s ? "primary" : "secondary"} disabled={busy} aria-pressed={event.status === s} onClick={() => event.status !== s && patch({ status: s }, `Check-in is now ${s}`)}>
              {s === "draft" ? "Draft" : s === "open" ? "Open check-in" : "Closed"}
            </Button>
          ))}
        </div>
        <p className="text-sm text-sub">Members can only be checked in while the event is open.</p>
        <Switch label="Only verified members can check in" description="Revoked HackIDs are always refused." checked={event.require_verified} onChange={(v) => patch({ require_verified: v })} />
      </Panel>

      <dl className="grid grid-cols-3 gap-3">
        {stat("Checked in", data.stats.total)}
        {stat("By QR", data.stats.qr)}
        {stat("Manual", data.stats.manual)}
      </dl>

      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Attendees</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={refresh}>Refresh</Button>
            <a href={`/api/events/${event.id}/export`} className={linkButtonClass("secondary")}><Download size={16} aria-hidden /> Export CSV</a>
          </div>
        </div>
        <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by name, username or HackID" aria-label="Filter attendees" />
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sub">{data.rows.length === 0 ? "Nobody has checked in yet." : "No attendees match."}</p>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.profile_id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{r.display_name} <span className="font-normal text-sub">@{r.username}</span></div>
                  <div className="truncate font-mono text-xs text-sub">{r.hackid} · {fmt(r.checked_in_at)} · {r.method === "qr" ? "QR" : `manual${r.checked_in_by ? ` by @${r.checked_in_by}` : ""}`}</div>
                </div>
                <button onClick={() => remove(r)} aria-label={`Remove ${r.display_name}'s check-in`} className="rounded-full p-2 text-sub hover:bg-raised hover:text-red"><Trash2 size={18} /></button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel className="space-y-4">
        <h2 className="text-lg font-semibold">Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title"><Input value={form.title} maxLength={100} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Location"><Input value={form.location} maxLength={120} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
          <Field label="Starts"><Input type="datetime-local" value={form.starts} onChange={(e) => setForm({ ...form, starts: e.target.value })} /></Field>
          <Field label="Ends"><Input type="datetime-local" value={form.ends} onChange={(e) => setForm({ ...form, ends: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Field label="Description"><Textarea value={form.description} maxLength={1000} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field></div>
        </div>
        <Button disabled={busy || !form.title.trim() || !form.starts} onClick={() => patch({ title: form.title, location: form.location || null, description: form.description || null, starts_at: new Date(form.starts).toISOString(), ends_at: form.ends ? new Date(form.ends).toISOString() : null })}>
          {busy && <Loader2 className="animate-spin" size={16} />} Save details
        </Button>
      </Panel>
    </div>
  );
}
