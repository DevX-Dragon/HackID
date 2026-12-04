"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/panel";

const REFRESH_MS = 60_000;

export function CheckinCode() {
  const [qr, setQr] = useState<string | null>(null);
  const [expires, setExpires] = useState<number>(0);
  const [left, setLeft] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const mint = useCallback(async () => {
    setBusy(true);
    const res = await fetch("/api/me/checkin-token", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setQr(null);
      setError(body.error ?? "Couldn't create a check-in code");
      return;
    }
    setError(null);
    setQr(body.qr);
    setExpires(new Date(body.expires_at).getTime());
    clearTimeout(timer.current);
    timer.current = setTimeout(mint, REFRESH_MS);
  }, []);

  useEffect(() => {
    mint();
    const onVisible = () => document.visibilityState === "visible" && mint();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [mint]);

  useEffect(() => {
    const tick = setInterval(() => setLeft(Math.max(0, Math.round((expires - Date.now()) / 1000))), 500);
    return () => clearInterval(tick);
  }, [expires]);

  return (
    <Panel className="mx-auto max-w-sm space-y-4 text-center">
      {error && <Notice tone="error" title={error} />}
      {qr ? (
        <img src={qr} alt="Your event check-in QR code" className="mx-auto aspect-square w-full max-w-[320px] rounded-2xl bg-white p-3" />
      ) : (
        !error && <div className="grid aspect-square place-items-center"><Loader2 className="animate-spin text-sub" aria-label="Loading" /></div>
      )}
      {qr && <p className="text-sm text-sub" aria-live="polite">{left > 0 ? `Refreshes in ${left}s` : "Refreshing…"}</p>}
      <Button variant="secondary" size="sm" onClick={mint} disabled={busy}><RefreshCw size={15} aria-hidden /> New code</Button>
    </Panel>
  );
}
