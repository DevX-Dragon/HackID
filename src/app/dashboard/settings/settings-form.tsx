"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Notice, Panel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";
import { countryList } from "@/lib/countries";
import type { PublicProfileSettings } from "@/types";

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
interface Project { id: string; title: string; description: string | null; url: string | null }

const tags = (v: string) => [...new Set(v.split(",").map((t) => t.trim()).filter(Boolean))];

export function SettingsForm({ initial, pub, projects: initialProjects, slackId, hackid, appUrl }: { initial: Initial; pub: PublicProfileSettings & { username?: string }; projects: Project[]; slackId: string | null; hackid: string; appUrl: string }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [p, setP] = useState<PublicProfileSettings>({
    is_public: pub.is_public, show_slack: pub.show_slack, show_country: pub.show_country, show_bio: pub.show_bio,
    show_skills: pub.show_skills, show_interests: pub.show_interests, show_projects: pub.show_projects, show_avatar: pub.show_avatar
  });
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
    await fetch(`/api/me/projects/${id}`, { method: "DELETE" });
    setProjects((x) => x.filter((y) => y.id !== id));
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
          <Switch label="Public profile" description="Lets people open your profile link and find you in Explore." checked={p.is_public} onChange={(v) => setP({ ...p, is_public: v })} />
          <Switch label="Show photo" checked={p.show_avatar} onChange={(v) => setP({ ...p, show_avatar: v })} />
          <Switch label="Show bio" checked={p.show_bio} onChange={(v) => setP({ ...p, show_bio: v })} />
          <Switch label="Show country" checked={p.show_country} onChange={(v) => setP({ ...p, show_country: v })} />
          <Switch label="Show skills" checked={p.show_skills} onChange={(v) => setP({ ...p, show_skills: v })} />
          <Switch label="Show interests" checked={p.show_interests} onChange={(v) => setP({ ...p, show_interests: v })} />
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
        <h2 className="text-lg font-semibold">Projects</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Project title" value={np.title} onChange={(e) => setNp({ ...np, title: e.target.value })} maxLength={80} />
          <Input placeholder="Link (https://)" value={np.url} onChange={(e) => setNp({ ...np, url: e.target.value })} inputMode="url" />
          <div className="sm:col-span-2"><Input placeholder="One-line description" value={np.description} onChange={(e) => setNp({ ...np, description: e.target.value })} maxLength={400} /></div>
        </div>
        <Button variant="secondary" size="sm" onClick={addProject}><Plus size={16} aria-hidden /> Add project</Button>
        <ul className="divide-y divide-line">
          {projects.map((x) => (
            <li key={x.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="font-semibold">{x.title}</div>
                {x.description && <div className="text-sm text-sub">{x.description}</div>}
                {x.url && <div className="truncate text-sm text-red">{x.url}</div>}
              </div>
              <button onClick={() => removeProject(x.id)} aria-label={`Remove ${x.title}`} className="rounded-full p-2 text-sub hover:bg-raised hover:text-red"><Trash2 size={18} /></button>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
