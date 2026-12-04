"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";

export function EventForm() {
  const router = useRouter();
  const [f, setF] = useState({ title: "", location: "", description: "", starts: "", ends: "" });
  const [requireVerified, setRequireVerified] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function create() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: f.title,
        location: f.location || null,
        description: f.description || null,
        starts_at: f.starts ? new Date(f.starts).toISOString() : "",
        ends_at: f.ends ? new Date(f.ends).toISOString() : null,
        require_verified: requireVerified
      })
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(body.issues?.[0] ? `${body.issues[0].path}: ${body.issues[0].message}` : body.error ?? "Couldn't create event");
    router.push(`/dashboard/events/${body.event.id}`);
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">New event</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title"><Input value={f.title} onChange={set("title")} maxLength={100} /></Field>
        <Field label="Location (optional)"><Input value={f.location} onChange={set("location")} maxLength={120} /></Field>
        <Field label="Starts"><Input type="datetime-local" value={f.starts} onChange={set("starts")} /></Field>
        <Field label="Ends (optional)"><Input type="datetime-local" value={f.ends} onChange={set("ends")} /></Field>
        <div className="sm:col-span-2"><Field label="Description (optional)" hint={`${f.description.length}/1000`}><Textarea value={f.description} onChange={set("description")} maxLength={1000} /></Field></div>
      </div>
      <Switch label="Only verified members can check in" description="Revoked HackIDs are always refused." checked={requireVerified} onChange={setRequireVerified} />
      {error && <Notice tone="error" title={error} />}
      <Button onClick={create} disabled={busy || !f.title.trim() || !f.starts}>
        {busy ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} aria-hidden />} Create event
      </Button>
    </div>
  );
}
