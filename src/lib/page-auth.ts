import { redirect } from "next/navigation";
import { isConfigured } from "./env";
import { getSession } from "./session";

export async function requirePageSession() {
  if (!isConfigured()) redirect("/login?error=not_configured");
  const s = await getSession().catch(() => null);
  if (!s) redirect("/login?error=session_expired");
  return s;
}
