import QRCode from "qrcode";
import { json, limit, requireSession, route } from "@/lib/api";
import { mintCheckinToken } from "@/lib/events";

export const dynamic = "force-dynamic";

export const POST = route(async (req) => {
  const s = await requireSession();
  await limit(req, "checkin-mint", 60, 12, s.profileId);
  const { url, expiresAt } = await mintCheckinToken(s.profileId);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 512, errorCorrectionLevel: "M", color: { dark: "#1f2d3d", light: "#ffffff" } });
  return json({ qr, expires_at: expiresAt });
});
