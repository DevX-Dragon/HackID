import sharp from "sharp";
import { ICON_SVG } from "./brand-svg";

let cache: Promise<Record<string, Buffer>> | null = null;

export function walletImages(): Promise<Record<string, Buffer>> {
  cache ??= (async () => {
    const out: Record<string, Buffer> = {};
    const render = (size: number) => sharp(Buffer.from(ICON_SVG), { density: 384 }).resize(size, size).png().toBuffer();
    for (const [suffix, k] of [["", 1], ["@2x", 2], ["@3x", 3]] as const) {
      out[`icon${suffix}.png`] = await render(29 * k);
      out[`logo${suffix}.png`] = await render(40 * k);
    }
    return out;
  })();
  return cache;
}
