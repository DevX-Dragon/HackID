import { ApiError } from "@/lib/api";
import { empty, json, walletRoute } from "@/lib/wallet/http";
import { changedSerials, isValidDeviceId, matchesPassType } from "@/lib/wallet/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = walletRoute(async (req, ctx: { params: { deviceId: string; passTypeId: string } }) => {
  if (!matchesPassType(ctx.params.passTypeId) || !isValidDeviceId(ctx.params.deviceId)) throw new ApiError(404, "Not found");
  const since = new URL(req.url).searchParams.get("passesUpdatedSince");
  const result = await changedSerials(ctx.params.deviceId, since);
  return result ? json(result) : empty(204);
});
