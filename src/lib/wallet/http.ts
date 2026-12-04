import { ApiError, errorResponse, json, limit } from "../api";
import { walletEnabled } from "./config";

/**
 * Wrapper for the PassKit web service endpoints called by iOS itself. Unlike route(), there is no
 * same-origin check (devices send no Origin header); these endpoints are authorised per pass instead,
 * by the ApplePass token. Returns 404 when Wallet is switched off so the surface isn't discoverable.
 */
export function walletRoute(handler: (req: Request, ctx: any) => Promise<Response>) {
  return async (req: Request, ctx: any) => {
    try {
      if (!walletEnabled()) throw new ApiError(404, "Not found");
      await limit(req, "wallet-ws", 60, 240);
      return await handler(req, ctx);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export const empty = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
export { json };
