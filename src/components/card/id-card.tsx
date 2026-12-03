import { forwardRef } from "react";
import { Lock } from "lucide-react";
import { countryFlag, countryName } from "@/lib/countries";
import { initials } from "@/lib/utils";
import type { CardData, CardSettings } from "@/types";
import { statusStyle } from "./verification-badge";

export const CARD_W = 860;
export const CARD_H = 540;

function lum(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}

function palette(s: CardSettings) {
  const dark = s.theme === "dark";
  const a = s.accent_color;
  switch (s.template) {
    case "developer":
      return dark
        ? { bg: "#0d1117", fg: "#e6edf3", sub: "#8b98a9", lock: "#161d28", lockFg: "#c9d4e0", line: "#243040" }
        : { bg: "#f1f4f8", fg: "#1a2433", sub: "#5d6c80", lock: "#e3e9f0", lockFg: "#2a3a50", line: "#cfd8e3" };
    case "minimal":
      return dark
        ? { bg: "#10151d", fg: "#f2f5f9", sub: "#98a6ba", lock: "#1a212c", lockFg: "#d5deea", line: "#2a3342" }
        : { bg: "#ffffff", fg: "#1f2d3d", sub: "#6a7b90", lock: "#f1f4f8", lockFg: "#33455c", line: "#e0e6ed" };
    case "creative": {
      const bg = dark ? `color-mix(in srgb, ${a} 48%, #0a0e15)` : a;
      const light = !dark && lum(a) > 0.42;
      return light
        ? { bg, fg: "#14202f", sub: "#14202fb3", lock: "#ffffffd9", lockFg: "#1f2d3d", line: "#14202f33" }
        : { bg, fg: "#ffffff", sub: "#ffffffcc", lock: "#0f1621d9", lockFg: "#f2f5f9", line: "#ffffff40" };
    }
    default:
      return dark
        ? { bg: "#1a212d", fg: "#f2f5f9", sub: "#98a6ba", lock: "#242d3b", lockFg: "#d5deea", line: "#33405266" }
        : { bg: "#fffdf8", fg: "#1f2d3d", sub: "#6a7b90", lock: "#f1ede2", lockFg: "#33455c", line: "#e4dfd1" };
  }
}

function Avatar({ data, size, shape, ring }: { data: CardData; size: number; shape: string; ring?: string }) {
  const style = { width: size, height: size, borderRadius: shape, boxShadow: ring ? `0 0 0 6px ${ring}` : undefined };
  return data.avatarUrl ? (
    <img src={data.avatarUrl} alt="" referrerPolicy="no-referrer" style={{ ...style, objectFit: "cover", background: "#e0e6ed" }} />
  ) : (
    <div style={{ ...style, background: "#e0e6ed", color: "#5b6b80", display: "grid", placeItems: "center", fontSize: size * 0.36, fontWeight: 700 }}>
      {initials(data.displayName)}
    </div>
  );
}

function Detail({ label, value, p }: { label: string; value: string; p: ReturnType<typeof palette> }) {
  return (
    <div>
      <div style={{ fontSize: 16, color: p.sub, letterSpacing: 0.2 }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 600, color: p.fg }}>{value}</div>
    </div>
  );
}

function Decor({ s, p }: { s: CardSettings; p: ReturnType<typeof palette> }) {
  const a = s.accent_color;
  if (s.template === "classic") {
    return (
      <div style={{ position: "absolute", inset: "0 0 auto 0", height: 14, background: a }} />
    );
  }
  if (s.template === "developer") {
    return (
      <>
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `radial-gradient(${p.line} 1.5px, transparent 1.5px)`,
            backgroundSize: "28px 28px",
            opacity: 0.8
          }}
        />
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 10, background: a }} />
      </>
    );
  }
  if (s.template === "creative") {
    return (
      <>
        <div style={{ position: "absolute", right: -120, top: -140, width: 420, height: 420, borderRadius: "50%", background: "#ffffff22" }} />
        <div style={{ position: "absolute", left: -90, bottom: 40, width: 260, height: 260, borderRadius: "46% 54% 60% 40%", background: "#00000018" }} />
        <div style={{ position: "absolute", right: 150, bottom: 120, width: 90, height: 90, borderRadius: 24, transform: "rotate(18deg)", background: "#ffffff26" }} />
      </>
    );
  }
  return <div style={{ position: "absolute", left: 56, top: 56, width: 14, height: 14, borderRadius: "50%", background: a }} />;
}

interface Props {
  data: CardData;
  settings?: CardSettings;
}

export const IdCard = forwardRef<HTMLDivElement, Props>(({ data, settings }, ref) => {
  const s = settings ?? data.settings;
  const p = palette(s);
  const vertical = s.layout === "vertical";
  const W = vertical ? CARD_H : CARD_W;
  const H = vertical ? CARD_W : CARD_H;
  const v = s.visibility_settings;
  const status = statusStyle[data.verification];
  const dev = s.template === "developer";
  const creative = s.template === "creative";
  const shape = creative ? "36px" : s.template === "minimal" ? "50%" : "20px";
  const since = new Date(data.memberSince).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const mono = dev ? "ui-monospace, SFMono-Regular, Menlo, monospace" : undefined;

  return (
    <div
      ref={ref}
      style={{
        width: W,
        height: H,
        background: p.bg,
        color: p.fg,
        borderRadius: 36,
        position: "relative",
        overflow: "hidden",
        fontFamily: '"Phantom Sans", system-ui, sans-serif',
        boxShadow: s.template === "minimal" ? `inset 0 0 0 2px ${p.line}` : undefined
      }}
    >
      <Decor s={s} p={p} />

      <div
        style={{
          position: "absolute",
          inset: "0 0 112px 0",
          padding: vertical ? "64px 48px 24px" : "40px 56px 16px 64px",
          overflow: "hidden",
          display: "flex",
          flexDirection: vertical ? "column" : "row",
          alignItems: vertical ? "flex-start" : "stretch",
          gap: vertical ? 28 : 44
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: vertical ? "flex-start" : "center", gap: 16 }}>
          <Avatar data={data} size={vertical ? 190 : 168} shape={shape} ring={creative ? "#ffffff55" : undefined} />
          {!vertical && (
            <div style={{ background: "#fff", padding: 8, borderRadius: 16, boxShadow: `0 0 0 2px ${p.line}` }}>
              <img src={data.qrDataUrl} alt="QR code linking to this member's verification page" width={124} height={124} style={{ display: "block" }} />
            </div>
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 20, color: p.sub, fontWeight: 600, fontFamily: mono }}>
              <span style={{ background: "#fff", borderRadius: 10, padding: 4, display: "inline-flex" }}>
                <img src="/brand/flag-standalone.svg" alt="" width={44} height={18} style={{ display: "block", height: 18, width: "auto" }} />
              </span>
              {dev ? "~/hackid/member" : "HackID member card"}
            </div>
            <div style={{ fontSize: vertical ? 54 : 58, lineHeight: 1.04, fontWeight: 700, marginTop: 22, letterSpacing: -1, wordBreak: "break-word", fontFamily: undefined }}>
              {data.displayName}
            </div>
            {v.username && (
              <div style={{ fontSize: 24, color: p.sub, marginTop: 6, fontFamily: mono }}>@{data.username}</div>
            )}
          </div>

          <div>
            <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: vertical ? 38 : 44, fontWeight: 700, letterSpacing: 1, color: s.template === "creative" ? p.fg : s.accent_color, marginBottom: 18 }}>
              {data.hackid}
            </div>
            <div style={{ display: "flex", gap: 40, flexWrap: "wrap" }}>
              {v.country && data.country && <Detail label="Country" value={`${countryFlag(data.country)} ${countryName(data.country)}`} p={p} />}
              {v.member_since && <Detail label="Member since" value={since} p={p} />}
            </div>
          </div>
        </div>

        {vertical && (
          <div style={{ position: "absolute", right: 48, top: 64, background: "#fff", padding: 10, borderRadius: 18, boxShadow: `0 0 0 2px ${p.line}` }}>
            <img src={data.qrDataUrl} alt="QR code linking to this member's verification page" width={170} height={170} style={{ display: "block" }} />
          </div>
        )}
      </div>

      <div
        style={{
          position: "absolute",
          left: 28,
          right: 28,
          bottom: 28,
          height: 84,
          borderRadius: 24,
          background: p.lock,
          color: p.lockFg,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 28px",
          gap: 16
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
          <span style={{ width: 40, height: 40, borderRadius: 14, background: `${status.color}26`, display: "grid", placeItems: "center", color: status.color, flexShrink: 0 }}>
            <status.Icon size={24} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: status.color, lineHeight: 1.1 }}>{status.label}</div>
            <div style={{ fontSize: 15, opacity: 0.85, whiteSpace: "nowrap" }}>{vertical ? "Via Hack Club Auth" : "Status from Hack Club Auth"}</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: vertical ? 13 : 14, textAlign: "right", opacity: 0.85, lineHeight: 1.25 }}>
          <Lock size={16} style={{ flexShrink: 0 }} />
          <span>
            Community-built.
            <br />
            Not an official Hack Club credential.
          </span>
        </div>
      </div>
    </div>
  );
});
IdCard.displayName = "IdCard";
