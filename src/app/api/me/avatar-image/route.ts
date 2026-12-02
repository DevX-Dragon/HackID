import { ApiError, requireSession, route } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function allowedHosts() {
  const hosts = new Set(["cachet.dunkirk.sh"]);
  try {
    hosts.add(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").host);
  } catch {}
  return hosts;
}

export const GET = route(async () => {
  const s = await requireSession();
  const { data } = await db().from("profiles").select("avatar_url").eq("id", s.profileId).single();
  if (!data?.avatar_url) throw new ApiError(404, "No avatar");
  const url = new URL(data.avatar_url);
  if (url.protocol !== "https:" || !allowedHosts().has(url.host)) throw new ApiError(404, "No avatar");
  const upstream = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(8000) });
  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !type.startsWith("image/")) throw new ApiError(404, "No avatar");
  const buf = Buffer.from(await upstream.arrayBuffer());
  if (buf.length > 4 * 1024 * 1024) throw new ApiError(404, "No avatar");
  return new Response(buf, { headers: { "Content-Type": type, "Cache-Control": "private, max-age=300" } });
});
