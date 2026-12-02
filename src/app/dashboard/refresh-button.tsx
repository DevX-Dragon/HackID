"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RefreshButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/verification/refresh", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMsg(body.error ?? "Couldn't refresh");
      return;
    }
    router.refresh();
  }

  return (
    <div className="text-right">
      <Button variant="secondary" size="sm" onClick={refresh} disabled={busy}>
        <RefreshCw size={16} className={busy ? "animate-spin" : ""} aria-hidden /> Refresh
      </Button>
      {msg && <p role="alert" className="mt-2 max-w-[240px] text-xs text-red">{msg}</p>}
    </div>
  );
}
