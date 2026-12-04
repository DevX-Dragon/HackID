import { empty, walletRoute } from "@/lib/wallet/http";

export const runtime = "nodejs";

export const POST = walletRoute(async (req) => {
  const body = await req.json().catch(() => null);
  const logs: unknown[] = Array.isArray(body?.logs) ? body.logs.slice(0, 20) : [];
  for (const l of logs) console.warn("wallet device log:", String(l).replace(/[\r\n]+/g, " ").slice(0, 300));
  return empty(200);
});
