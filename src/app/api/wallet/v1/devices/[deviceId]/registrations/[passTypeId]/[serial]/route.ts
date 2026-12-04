import { ApiError } from "@/lib/api";
import { empty, walletRoute } from "@/lib/wallet/http";
import { getPassBySerial, isAuthorized, isValidDeviceId, isValidPushToken, matchesPassType, registerDevice, unregisterDevice } from "@/lib/wallet/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function guard(req: Request, p: { deviceId: string; passTypeId: string; serial: string }) {
  if (!matchesPassType(p.passTypeId) || !isValidDeviceId(p.deviceId)) throw new ApiError(404, "Not found");
  if (!isAuthorized(p.serial, req.headers.get("authorization"))) throw new ApiError(401, "Unauthorized");
  if (!(await getPassBySerial(p.serial))) throw new ApiError(404, "Not found");
}

export const POST = walletRoute(async (req, ctx: { params: { deviceId: string; passTypeId: string; serial: string } }) => {
  await guard(req, ctx.params);
  const body = await req.json().catch(() => null);
  if (!isValidPushToken(body?.pushToken)) throw new ApiError(400, "Invalid push token");
  const result = await registerDevice(ctx.params.serial, ctx.params.deviceId, body.pushToken);
  return empty(result === "created" ? 201 : 200);
});

export const DELETE = walletRoute(async (req, ctx: { params: { deviceId: string; passTypeId: string; serial: string } }) => {
  await guard(req, ctx.params);
  await unregisterDevice(ctx.params.serial, ctx.params.deviceId);
  return empty(200);
});
