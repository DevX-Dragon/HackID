"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import jsQR from "jsqr";
import { Camera, CameraOff, CheckCircle2, Loader2, Search, XCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Notice, Panel } from "@/components/ui/panel";

interface Result { status: "checked_in" | "duplicate" | "rejected"; message: string; member?: { display_name: string; username: string; hackid: string }; checked_in_at?: string }
interface Found { profile_id: string; display_name: string; username: string; hackid: string }

const look = {
  checked_in: { cls: "border-green bg-green/10", Icon: CheckCircle2, title: "Checked in" },
  duplicate: { cls: "border-yellow bg-yellow/10", Icon: AlertTriangle, title: "Already checked in" },
  rejected: { cls: "border-red bg-red/10", Icon: XCircle, title: "Not checked in" }
} as const;

export function Scanner({ eventId, title, status }: { eventId: string; title: string; status: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef<number>();
  const busy = useRef(false);
  const lastCode = useRef({ code: "", at: 0 });
  const clearTimer = useRef<ReturnType<typeof setTimeout>>();
  const [running, setRunning] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [searching, setSearching] = useState(false);

  const show = useCallback((r: Result) => {
    setResult(r);
    clearTimeout(clearTimer.current);
    clearTimer.current = setTimeout(() => setResult(null), 4000);
    if (r.status === "checked_in") navigator.vibrate?.(60);
  }, []);

  const submit = useCallback(async (code: string) => {
    busy.current = true;
    try {
      const res = await fetch(`/api/events/${eventId}/checkin`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const body = await res.json().catch(() => ({}));
      show(res.ok ? body.result : { status: "rejected", message: body.error ?? "Check-in failed" });
    } catch {
      show({ status: "rejected", message: "Network error. Try again." });
    } finally {
      busy.current = false;
    }
  }, [eventId, show]);

  const stop = useCallback(() => {
    if (raf.current) cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setRunning(false);
  }, []);

  const loop = useCallback(() => {
    const v = video.current, c = canvas.current;
    if (v && c && v.readyState >= 2 && !busy.current) {
      const scale = Math.min(1, 640 / v.videoWidth);
      c.width = Math.round(v.videoWidth * scale);
      c.height = Math.round(v.videoHeight * scale);
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(v, 0, 0, c.width, c.height);
        const img = ctx.getImageData(0, 0, c.width, c.height);
        const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        // Ignore the same code for 3s so one QR held in view doesn't fire repeatedly.
        if (hit?.data && (hit.data !== lastCode.current.code || Date.now() - lastCode.current.at > 3000)) {
          lastCode.current = { code: hit.data, at: Date.now() };
          void submit(hit.data);
        }
      }
    }
    raf.current = requestAnimationFrame(loop);
  }, [submit]);

  async function start() {
    setCamError(null);
    if (!navigator.mediaDevices?.getUserMedia) return setCamError("Camera access needs a secure (https) connection and a supported browser.");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play();
      }
      setRunning(true);
      raf.current = requestAnimationFrame(loop);
    } catch (e: any) {
      setCamError(e?.name === "NotAllowedError" ? "Camera permission was denied. Allow camera access in your browser settings, or use manual check-in below." : "Couldn't start the camera. Use manual check-in below.");
    }
  }

  useEffect(() => () => { stop(); clearTimeout(clearTimer.current); }, [stop]);

  useEffect(() => {
    if (q.trim().length < 2) return setFound([]);
    setSearching(true);
    const t = setTimeout(async () => {
      const res = await fetch(`/api/events/${eventId}/search?q=${encodeURIComponent(q)}`);
      setFound(res.ok ? (await res.json()).members : []);
      setSearching(false);
    }, 300);
    return () => clearTimeout(t);
  }, [q, eventId]);

  async function manual(m: Found) {
    const res = await fetch(`/api/events/${eventId}/attendance`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_id: m.profile_id }) });
    const body = await res.json().catch(() => ({}));
    show(res.ok ? body.result : { status: "rejected", message: body.error ?? "Check-in failed" });
  }

  const L = result ? look[result.status] : null;
  return (
    <div className="space-y-5">
      <div>
        <Link href={`/dashboard/events/${eventId}`} className="text-sm font-semibold text-red">← {title}</Link>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Scan check-ins</h1>
      </div>
      {status !== "open" && <Notice tone="warn" title="Check-in isn't open">Set the event to Open on the event page before scanning.</Notice>}

      <Panel className="space-y-4 !p-4">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-2xl bg-black sm:aspect-video">
          <video ref={video} muted playsInline className="h-full w-full object-cover" aria-label="Camera preview" />
          {!running && <div className="absolute inset-0 grid place-items-center text-white/70"><CameraOff size={36} aria-hidden /></div>}
        </div>
        <canvas ref={canvas} className="hidden" />
        <div className="flex justify-center">
          {running ? <Button variant="secondary" onClick={stop}><CameraOff size={18} aria-hidden /> Stop camera</Button> : <Button onClick={start}><Camera size={18} aria-hidden /> Start camera</Button>}
        </div>
        {camError && <Notice tone="error" title={camError} />}
      </Panel>

      <div aria-live="assertive" className="min-h-[5.5rem]">
        {result && L && (
          <div className={`flex items-center gap-4 rounded-card border-2 p-5 ${L.cls}`}>
            <L.Icon size={36} aria-hidden />
            <div className="min-w-0">
              <div className="text-lg font-bold">{L.title}</div>
              <div className="truncate">{result.member ? `${result.member.display_name} · ${result.member.hackid}` : result.message}</div>
              {result.member && result.status !== "checked_in" && <div className="text-sm">{result.message}{result.checked_in_at ? ` (${new Date(result.checked_in_at).toLocaleTimeString("en-US", { timeStyle: "short" })})` : ""}</div>}
            </div>
          </div>
        )}
      </div>

      <Panel className="space-y-3">
        <h2 className="text-lg font-semibold">Manual check-in</h2>
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sub" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, username or HackID" aria-label="Search members" className="pl-10" />
        </div>
        {searching && <Loader2 className="animate-spin text-sub" size={18} aria-label="Searching" />}
        <ul className="divide-y divide-line">
          {found.map((m) => (
            <li key={m.profile_id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0"><div className="truncate font-semibold">{m.display_name} <span className="font-normal text-sub">@{m.username}</span></div><div className="font-mono text-xs text-sub">{m.hackid}</div></div>
              <Button size="sm" variant="secondary" onClick={() => manual(m)} disabled={status !== "open"}>Check in</Button>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
