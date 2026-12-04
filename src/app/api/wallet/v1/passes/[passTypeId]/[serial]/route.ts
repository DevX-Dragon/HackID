import { ApiError } from "@/lib/api";
import { empty, walletRoute } from "@/lib/wallet/http";
import { generatePkpass } from "@/lib/wallet/pass";
import { getPassBySerial, isAuthorized, matchesPassType } from "@/lib/wallet/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = walletRoute(async (req, ctx: { params: { passTypeId: string; serial: string } }) => {
  const { passTypeId, serial } = ctx.params;
  if (!matchesPassType(passTypeId)) throw new ApiError(404, "Not found");
  if (!isAuthorized(serial, req.headers.get("authorization"))) throw new ApiError(401, "Unauthorized");
  const meta = await getPassBySerial(serial);
  if (!meta) throw new ApiError(404, "Not found");

  const modified = new Date(Math.floor(Date.parse(meta.updated_at) / 1000) * 1000);
  const since = req.headers.get("if-modified-since");
  if (since && Date.parse(since) >= modified.getTime()) return empty(304);

  const { buffer } = await generatePkpass(meta.profile_id);
  return new Response(new Uint8Array(buffer), {
    headers: { "Content-Type": "application/vnd.apple.pkpass", "Last-Modified": modified.toUTCString(), "Cache-Control": "no-store" }
  });
});
