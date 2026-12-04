"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { ImagePlus, Loader2, Lock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Notice, Panel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";
import { countryList } from "@/lib/countries";
import type { PublicProfileSettings } from "@/types";
import { BadgeCard, type BadgeView } from "@/components/badges/badge-chip";
import { ProjectRow, type Project } from "./project-row";

interface Initial {
  display_name: string;
  username: string;
  bio: string;
  country: string;
  skills: string;
  interests: string;
  github: string;
  website: string;
  twitter: string;
  mastodon: string;
}

const tags = (v: string) => [...new Set(v.split(",").map((t) => t.trim()).filter(Boolean))];

export function SettingsForm({ initial, pub, projects: initialProjects, slackId, hackid, appUrl, coverUrl, badges }: { initial: Initial; pub: PublicProfileSettings & { username?: string }; projects: Project[]; slackId: string | null; hackid: string; appUrl: string; coverUrl: string | null; badges: BadgeView[] }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [p, setP] = useState<PublicProfileSettings>({
    is_public: pub.is_public, show_slack: pub.show_slack, show_country: pub.show_country, show_bio: pub.show_bio,
    show_skills: pub.show_skills, show_interests: pub.show_interests, show_projects: pub.show_projects, show_avatar: pub.show_avatar,
    show_in_directory: pub.show_in_directory ?? true,
    show_badges: pub.show_badges ?? true
  });
  const [cover, setCover] = useState(coverUrl);
  const [coverBusy, setCoverBusy] = useState(false);
  const coverInput = useRef<HTMLInputElement>(null);
  const [projects, setProjects] = useState(initialProjects);
  const [np, setNp] = useState({ title: "", description: "", url: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const countries = countryList();
  const upd = (k: keyof Initial) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/me/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        display_name: f.display_name,
        username: f.username,
        bio: f.bio.trim() ? f.bio : null,
        country: f.country || null,
        skills: tags(f.skills),
        interests: tags(f.interests),
        social_links: { github: f.github, website: f.website, twitter: f.twitter, mastodon: f.mastodon },
        public: p
      })
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      const detail = body.issues?.[0] ? `${body.issues[0].path}: ${body.issues[0].message}` : body.error;
      return setMsg({ tone: "error", text: detail ?? "Couldn't save" });
    }
    setMsg({ tone: "ok", text: "Profile saved" });
    router.refresh();
  }

  async function addProject() {
    if (!np.title.trim()) return;
    const res = await fetch("/api/me/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: np.title, description: np.description || null, url: np.url || null })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ tone: "error", text: body.issues?.[0]?.message ?? body.error ?? "Couldn't add project" });
    setProjects((x) => [body.project, ...x]);
    setNp({ title: "", description: "", url: "" });
  }

  async function removeProject(id: string) {
    const res = await fetch(`/api/me/projects/${id}`, { method: "DELETE" });
    if (!res.ok) return setMsg({ tone: "error", text: "Couldn't remove project" });
    setProjects((x) => x.filter((y) => y.id !== id));
  }

  async function uploadCover(file: File | undefined) {
    if (!file) return;
    setCoverBusy(true);
    const form = new FormData();
    form.set("file", file);
    const res = await fetch("/api/me/cover", { method: "POST", body: form });
    const body = await res.json().catch(() => ({}));
    setCoverBusy(false);
    if (coverInput.current) coverInput.current.value = "";
    if (!res.ok) return setMsg({ tone: "error", text: body.error ?? "Couldn't upload cover" });
    setCover(body.cover_url);
  }

  async function removeCover() {
    setCoverBusy(true);
    const res = await fetch("/api/me/cover", { method: "DELETE" });
    setCoverBusy(false);
    if (!res.ok) return setMsg({ tone: "error", text: "Couldn't remove cover" });
    setCover(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Profile</h1>
        <p className="mt-1 text-sub">What people see when your profile is public.</p>
      </div>

      <Panel className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Lock size={18} aria-hidden /> From Hack Club Auth</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-sub">HackID</dt><dd className="font-mono font-semibold">{hackid}</dd></div>
          <div><dt className="text-sub">Slack ID</dt><dd className="font-mono font-semibold">{slackId ?? "Not linked"}</dd></div>
        </dl>
        <p className="text-xs text-sub">These can&apos;t be edited here. Your Slack ID is private unless you turn on &quot;Show Slack ID&quot; below.</p>
      </Panel>

      <Panel className="space-y-3">
        <h2 className="text-lg font-semibold">Cover image</h2>
        {cover ? (
          <img src={cover} alt="Your profile cover" className="aspect-[3/1] w-full rounded-ctl object-cover" />
        ) : (
          <div className="grid aspect-[3/1] w-full place-items-center rounded-ctl bg-raised text-sm text-sub">No cover image yet</div>
        )}
        <div className="flex flex-wrap gap-2">
          <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" aria-label="Upload cover image" onChange={(e) => uploadCover(e.target.files?.[0])} />
          <Button size="sm" variant="secondary" disabled={coverBusy} onClick={() => coverInput.current?.click()}>
            {coverBusy ? <Loader2 className="animate-spin" size={15} /> : <ImagePlus size={15} aria-hidden />} {cover ? "Replace cover" : "Upload cover"}
          </Button>
          {cover && <Button size="sm" variant="ghost" disabled={coverBusy} onClick={removeCover}>Remove</Button>}
        </div>
        <p className="text-xs text-sub">Shown at the top of your public profile. Cropped to 3:1; JPEG, PNG, WebP or GIF up to 4 MB.</p>
      </Panel>

      <Panel className="grid gap-5 sm:grid-cols-2">
        <Field label="Display name"><Input value={f.display_name} onChange={upd("display_name")} maxLength={60} /></Field>
        <Field label="Username" hint={`${appUrl}/u/${f.username || "username"}`}><Input value={f.username} onChange={upd("username")} maxLength={30} autoCapitalize="none" /></Field>
        <div className="sm:col-span-2"><Field label="Bio" hint={`${f.bio.length}/280`}><Textarea value={f.bio} onChange={upd("bio")} maxLength={280} /></Field></div>
        <Field label="Country" hint="Self-declared. Hack Club Auth doesn't share location with community apps.">
          <select value={f.country} onChange={upd("country")} className="h-11 w-full rounded-ctl border border-line bg-surface px-4">
            <option value="">Prefer not to say</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </Field>
        <span />
        <Field label="Skills" hint="Comma-separated, up to 12"><Input value={f.skills} onChange={upd("skills")} placeholder="Python, Design, Hardware" /></Field>
        <Field label="Interests" hint="Comma-separated, up to 12"><Input value={f.interests} onChange={upd("interests")} placeholder="Robotics, Games" /></Field>
        <Field label="GitHub username"><Input value={f.github} onChange={upd("github")} /></Field>
        <Field label="Website"><Input value={f.website} onChange={upd("website")} placeholder="https://" inputMode="url" /></Field>
        <Field label="X / Twitter username"><Input value={f.twitter} onChange={upd("twitter")} /></Field>
        <Field label="Mastodon profile URL"><Input value={f.mastodon} onChange={upd("mastodon")} placeholder="https://" inputMode="url" /></Field>
      </Panel>

      <Panel>
        <h2 className="text-lg font-semibold">Privacy</h2>
        <div className="mt-2 divide-y divide-line">
          <Switch label="Public profile" description="Lets people open your profile link." checked={p.is_public} onChange={(v) => setP({ ...p, is_public: v })} />
          <Switch label="List me in Explore" description="Appear in member search, Featured and Recently joined. Needs a public profile." checked={p.is_public && p.show_in_directory} onChange={(v) => setP({ ...p, show_in_directory: v })} disabled={!p.is_public} />
          <Switch label="Show photo" checked={p.show_avatar} onChange={(v) => setP({ ...p, show_avatar: v })} />
          <Switch label="Show bio" checked={p.show_bio} onChange={(v) => setP({ ...p, show_bio: v })} />
          <Switch label="Show country" checked={p.show_country} onChange={(v) => setP({ ...p, show_country: v })} />
          <Switch label="Show skills" checked={p.show_skills} onChange={(v) => setP({ ...p, show_skills: v })} />
          <Switch label="Show interests" checked={p.show_interests} onChange={(v) => setP({ ...p, show_interests: v })} />
          <Switch label="Show badges" description="Badges on your public profile and in community activity." checked={p.show_badges} onChange={(v) => setP({ ...p, show_badges: v })} />
          <Switch label="Show projects" checked={p.show_projects} onChange={(v) => setP({ ...p, show_projects: v })} />
          <Switch label="Show Slack ID" description="Off by default. Anyone viewing your public profile could see it." checked={p.show_slack} onChange={(v) => setP({ ...p, show_slack: v })} disabled={!slackId} />
        </div>
        <p className="mt-3 text-sm text-sub">Your email and sign-in tokens are never shown to anyone.</p>
      </Panel>

      {msg && <Notice tone={msg.tone} title={msg.text} />}
      <Button onClick={save} disabled={busy}>
        {busy && <Loader2 className="animate-spin" size={18} />} Save profile
      </Button>

      <Panel className="space-y-4">
        <h2 className="text-lg font-semibold">Your badges</h2>
        {badges.length === 0 ? (
          <p className="text-sm text-sub">No badges yet. Badges are either verified automatically from HackID data or awarded by the HackID team, and show up here when you earn one.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">{badges.map((b) => <li key={b.id}><BadgeCard b={b} /></li>)}</ul>
        )}
      </Panel>

      <Panel className="space-y-4">
        <h2 className="text-lg font-semibold">Projects</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Project title" value={np.title} onChange={(e) => setNp({ ...np, title: e.target.value })} maxLength={80} />
          <Input placeholder="Link (https://)" value={np.url} onChange={(e) => setNp({ ...np, url: e.target.value })} inputMode="url" />
          <div className="sm:col-span-2"><Input placeholder="One-line description" value={np.description} onChange={(e) => setNp({ ...np, description: e.target.value })} maxLength={400} /></div>
        </div>
        <Button variant="secondary" size="sm" onClick={addProject}><Plus size={16} aria-hidden /> Add project</Button>
        <ul className="divide-y divide-line">
          {projects.map((x) => (
            <ProjectRow
              key={x.id}
              project={x}
              onChange={(np2) => setProjects((l) => l.map((y) => (y.id === np2.id ? np2 : y)))}
              onRemove={() => removeProject(x.id)}
              onError={(text) => setMsg({ tone: "error", text })}
            />
          ))}
        </ul>
      </Panel>
    </div>
  );
}
