import { json, route } from "@/lib/api";
import { isConfigured } from "@/lib/env";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  if (!isConfigured()) return json({ authenticated: false, configured: false });
  const s = await getSession();
  return json({ authenticated: !!s, configured: true, isAdmin: s?.isAdmin ?? false });
});
