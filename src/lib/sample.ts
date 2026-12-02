import QRCode from "qrcode";
import { appUrl } from "./env";
import type { CardData } from "@/types";

export async function sampleCard(overrides?: Partial<CardData>): Promise<CardData> {
  const qr = await QRCode.toDataURL(`${appUrl()}/`, { margin: 1, width: 512, color: { dark: "#1f2d3d", light: "#ffffff" } });
  return {
    displayName: "Heidi Hacksworth",
    username: "heidi",
    hackid: "HC-2026-000042",
    country: "US",
    memberSince: "2024-03-14T00:00:00Z",
    avatarUrl: null,
    verification: "verified",
    qrDataUrl: qr,
    settings: {
      template: "classic",
      theme: "light",
      accent_color: "#ec3750",
      layout: "horizontal",
      visibility_settings: { country: true, member_since: true, username: true }
    },
    ...overrides
  };
}
