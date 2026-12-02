"use client";
import { useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

export function ReportButton({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function submit() {
    const res = await fetch(`/api/members/${username}/report`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) return setMsg("Sign in to report a profile.");
    if (!res.ok) return setMsg(body.issues?.[0]?.message ?? body.error ?? "Couldn't send report");
    setMsg("Thanks. A moderator will take a look.");
    setOpen(false);
    setReason("");
  }

  return (
    <div>
      {!open && (
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 text-sm font-medium text-sub hover:text-red">
          <Flag size={15} aria-hidden /> Report this profile
        </button>
      )}
      {open && (
        <div className="max-w-md space-y-3">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What's wrong with this profile?" maxLength={500} aria-label="Reason for report" />
          <div className="flex gap-2">
            <Button size="sm" onClick={submit} disabled={reason.trim().length < 5}>Send report</Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
      {msg && <p role="status" className="mt-2 text-sm text-sub">{msg}</p>}
    </div>
  );
}
