import type { CardSettings } from "@/types";

type Rgb = [number, number, number];

function parse(hex: string): Rgb {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i] * t + b[i] * (1 - t))) as Rgb;
const css = (c: Rgb) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

/**
 * The same four card palettes as src/components/card/id-card.tsx, as rgb() strings (Wallet doesn't take
 * hex or alpha). Semi-transparent label colours from the web card are pre-blended onto the background.
 */
export function passColors(s: Pick<CardSettings, "template" | "theme" | "accent_color">) {
  const dark = s.theme === "dark";
  const accent = parse(/^#[0-9a-f]{3,8}$/i.test(s.accent_color) ? s.accent_color : "#ec3750");
  let bg: Rgb, fg: Rgb, sub: Rgb;
  switch (s.template) {
    case "developer":
      [bg, fg, sub] = dark ? [parse("#0d1117"), parse("#e6edf3"), parse("#8b98a9")] : [parse("#f1f4f8"), parse("#1a2433"), parse("#5d6c80")];
      break;
    case "minimal":
      [bg, fg, sub] = dark ? [parse("#10151d"), parse("#f2f5f9"), parse("#98a6ba")] : [parse("#ffffff"), parse("#1f2d3d"), parse("#6a7b90")];
      break;
    case "creative": {
      bg = dark ? mix(accent, parse("#0a0e15"), 0.48) : accent;
      fg = dark ? parse("#14202f") : parse("#ffffff");
      sub = mix(fg, bg, 0.8);
      break;
    }
    default:
      [bg, fg, sub] = dark ? [parse("#1a212d"), parse("#f2f5f9"), parse("#98a6ba")] : [parse("#fffdf8"), parse("#1f2d3d"), parse("#6a7b90")];
  }
  return { backgroundColor: css(bg), foregroundColor: css(fg), labelColor: css(sub) };
}
