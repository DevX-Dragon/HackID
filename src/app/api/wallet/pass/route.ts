import { ApiError, limit, requireSession, route } from "@/lib/api";
import { walletEnabled } from "@/lib/wallet/config";
import { generatePkpass } from "@/lib/wallet/pass";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  if (!walletEnabled()) throw new ApiError(404, "Not found");
  const s = await requireSession();
  await limit(req, "wallet-pass", 600, 10, s.profileId);
  const { buffer, verification } = await generatePkpass(s.profileId);
  if (verification === "revoked") throw new ApiError(403, "Your HackID can't be added to Wallet right now");
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.apple.pkpass",
      "Content-Disposition": 'attachment; filename="hackid.pkpass"',
      "Cache-Control": "no-store"
    }
  });
});
