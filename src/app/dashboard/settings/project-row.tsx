"use client";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface Project {
  id: string;
  title: string;
  description: string | null;
  url: string | null;
  image_url?: string | null;
}

export function ProjectRow({ project, onChange, onRemove, onError }: { project: Project; onChange: (p: Project) => void; onRemove: () => void; onError: (m: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: project.title, description: project.description ?? "", url: project.url ?? "" });
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  async function save() {
    setBusy(true);
    const res = await fetch(`/api/me/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: draft.title, description: draft.description || null, url: draft.url || null })
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return onError(body.issues?.[0]?.message ?? body.error ?? "Couldn't save project");
    onChange(body.project);
    setEditing(false);
  }

  async function upload(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    const form = new FormData();
    form.set("file", f);
    const res = await fetch(`/api/me/projects/${project.id}/image`, { method: "POST", body: form });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (file.current) file.current.value = "";
    if (!res.ok) return onError(body.error ?? "Couldn't upload image");
    onChange({ ...project, image_url: body.image_url });
  }

  async function removeImage() {
    setBusy(true);
    const res = await fetch(`/api/me/projects/${project.id}/image`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) return onError("Couldn't remove image");
    onChange({ ...project, image_url: null });
  }

  return (
    <li className="space-y-3 py-4">
      <div className="flex items-start gap-4">
        {project.image_url ? (
          <img src={project.image_url} alt="" className="aspect-video w-28 shrink-0 rounded-ctl object-cover sm:w-36" />
        ) : (
          <div className="grid aspect-video w-28 shrink-0 place-items-center rounded-ctl bg-raised text-sub sm:w-36"><ImagePlus size={20} aria-hidden /></div>
        )}
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="space-y-2">
              <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={80} aria-label="Project title" />
              <Input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={400} placeholder="One-line description" aria-label="Description" />
              <Input value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://" inputMode="url" aria-label="Link" />
            </div>
          ) : (
            <>
              <div className="font-semibold">{project.title}</div>
              {project.description && <div className="text-sm text-sub">{project.description}</div>}
              {project.url && <div className="truncate text-sm text-red">{project.url}</div>}
            </>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          {!editing && <button onClick={() => setEditing(true)} aria-label={`Edit ${project.title}`} className="rounded-full p-2 text-sub hover:bg-raised hover:text-ink"><Pencil size={18} /></button>}
          <button onClick={onRemove} aria-label={`Remove ${project.title}`} className="rounded-full p-2 text-sub hover:bg-raised hover:text-red"><Trash2 size={18} /></button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" id={`img-${project.id}`} onChange={(e) => upload(e.target.files?.[0])} />
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => file.current?.click()}>
          {busy ? <Loader2 className="animate-spin" size={15} /> : <ImagePlus size={15} aria-hidden />} {project.image_url ? "Replace image" : "Add image"}
        </Button>
        {project.image_url && <Button size="sm" variant="ghost" disabled={busy} onClick={removeImage}><X size={15} aria-hidden /> Remove image</Button>}
        {editing && (
          <>
            <Button size="sm" disabled={busy || !draft.title.trim()} onClick={save}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setDraft({ title: project.title, description: project.description ?? "", url: project.url ?? "" }); }}>Cancel</Button>
          </>
        )}
      </div>
    </li>
  );
}
