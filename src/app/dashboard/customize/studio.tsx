"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImageUp, Loader2, Lock, RotateCcw, Save } from "lucide-react";
import { CardFrame } from "@/components/card/card-frame";
import { IdCard } from "@/components/card/id-card";
import { useAvatarData } from "@/components/card/use-avatar-data";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { CardData, CardSettings, CardTemplate } from "@/types";

const DEFAULTS: CardSettings = {
  template: "classic",
  theme: "light",
  accent_color: "#ec3750",
  layout: "horizontal",
  visibility_settings: { country: true, member_since: true, username: true }
};

const templates: { id: CardTemplate; name: string; note: string }[] = [
  { id: "classic", name: "Classic", note: "Traditional student ID" },
  { id: "developer", name: "Developer", note: "Dark and technical" },
  { id: "minimal", name: "Minimal", note: "Simple and professional" },
  { id: "creative", name: "Creative", note: "Colorful and expressive" }
];

const swatches = ["#ec3750", "#ff8c37", "#f1c40f", "#33d6a6", "#5bc0de", "#338eda", "#a633d6", "#1f2d3d"];

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full bg-raised p-1">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", value === o.id ? "bg-surface shadow" : "text-sub")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Studio({ initial }: { initial: CardData }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState<CardSettings>(initial.settings);
  const [draft, setDraft] = useState<CardSettings>(initial.settings);
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const avatarData = useAvatarData(!!avatarUrl, avatarUrl);
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  const data: CardData = { ...initial, avatarUrl: avatarUrl ? avatarData : null };

  const set = (p: Partial<CardSettings>) => setDraft((d) => ({ ...d, ...p }));
  const setVis = (k: keyof CardSettings["visibility_settings"], v: boolean) =>
    setDraft((d) => ({ ...d, visibility_settings: { ...d.visibility_settings, [k]: v } }));

  async function save() {
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/me/card", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
    setBusy(false);
    if (!res.ok) {
      setStatus({ tone: "error", text: "Couldn't save your design. Try again." });
      return;
    }
    setSaved(draft);
    setStatus({ tone: "ok", text: "Design saved" });
    router.refresh();
  }

  async function upload(file: File) {
    setUploading(true);
    setStatus(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/me/avatar", { method: "POST", body: form });
    const body = await res.json().catch(() => ({}));
    setUploading(false);
    if (!res.ok) return setStatus({ tone: "error", text: body.error ?? "Upload failed" });
    setAvatarUrl(body.avatar_url);
    setStatus({ tone: "ok", text: "Photo updated" });
    router.refresh();
  }

  async function resetPhoto() {
    await fetch("/api/me/avatar", { method: "DELETE" });
    router.refresh();
    window.location.reload();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Customize</h1>
        <p className="mt-1 text-sub">Changes show on the card instantly. Save when you like it.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <div className="xl:sticky xl:top-6 xl:self-start">
          <CardFrame vertical={draft.layout === "vertical"} className="mx-auto max-w-[620px] xl:max-w-none">
            <IdCard data={data} settings={draft} />
          </CardFrame>
          <div className="mt-4 flex items-start gap-2 text-sm text-sub">
            <Lock size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>The HackID number, QR code and verification badge are locked. They come from Hack Club Auth and look the same in every design.</span>
          </div>
        </div>

        <div className="space-y-5">
          <Panel className="space-y-4">
            <h2 className="text-lg font-semibold">Template</h2>
            <div className="grid grid-cols-2 gap-3">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => set({ template: t.id })}
                  aria-pressed={draft.template === t.id}
                  className={cn("rounded-ctl border-2 p-4 text-left", draft.template === t.id ? "border-red bg-red/5" : "border-line hover:border-sub")}
                >
                  <div className="font-semibold">{t.name}</div>
                  <div className="text-xs text-sub">{t.note}</div>
                </button>
              ))}
            </div>
          </Panel>

          <Panel className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold">Color</h2>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {swatches.map((c) => (
                  <button
                    key={c}
                    aria-label={`Accent ${c}`}
                    aria-pressed={draft.accent_color === c}
                    onClick={() => set({ accent_color: c })}
                    className={cn("h-9 w-9 rounded-full ring-offset-2 ring-offset-surface", draft.accent_color === c && "ring-2 ring-ink")}
                    style={{ background: c }}
                  />
                ))}
                <label className="ml-1 flex items-center gap-2 text-sm text-sub">
                  <input type="color" value={draft.accent_color} onChange={(e) => set({ accent_color: e.target.value })} className="h-9 w-12 cursor-pointer rounded-lg border border-line bg-transparent" aria-label="Custom accent color" />
                  Custom
                </label>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Seg label="Card mode" value={draft.theme} onChange={(theme) => set({ theme })} options={[{ id: "light", label: "Light" }, { id: "dark", label: "Dark" }]} />
              <Seg label="Layout" value={draft.layout} onChange={(layout) => set({ layout })} options={[{ id: "horizontal", label: "Wide" }, { id: "vertical", label: "Tall" }]} />
            </div>
          </Panel>

          <Panel>
            <h2 className="text-lg font-semibold">Photo</h2>
            <div className="mt-3 flex flex-wrap gap-3">
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="animate-spin" size={16} /> : <ImageUp size={16} aria-hidden />} Upload photo
              </Button>
              <Button variant="ghost" size="sm" onClick={resetPhoto}>Use Slack photo</Button>
            </div>
            <p className="mt-2 text-xs text-sub">Photos are cropped square and re-encoded. Up to 4 MB.</p>
          </Panel>

          <Panel>
            <h2 className="text-lg font-semibold">Show on card</h2>
            <div className="mt-2 divide-y divide-line">
              <Switch label="Username" checked={draft.visibility_settings.username} onChange={(v) => setVis("username", v)} />
              <Switch label="Country" checked={draft.visibility_settings.country} onChange={(v) => setVis("country", v)} description="Set your country in Profile." />
              <Switch label="Member since" checked={draft.visibility_settings.member_since} onChange={(v) => setVis("member_since", v)} />
            </div>
          </Panel>

          {status && <Notice tone={status.tone} title={status.text} />}
          <div className="flex flex-wrap gap-3">
            <Button onClick={save} disabled={!dirty || busy}>
              {busy ? <Loader2 className="animate-spin" size={18} /> : dirty ? <Save size={18} aria-hidden /> : <Check size={18} aria-hidden />}
              {dirty ? "Save changes" : "Saved"}
            </Button>
            <Button variant="secondary" onClick={() => setDraft(DEFAULTS)} disabled={JSON.stringify(draft) === JSON.stringify(DEFAULTS)}>
              <RotateCcw size={18} aria-hidden /> Reset design
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
