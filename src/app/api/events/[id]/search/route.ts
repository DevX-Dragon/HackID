import { json, limit, route } from "@/lib/api";
import { requireManagedEvent, searchMembers } from "@/lib/events";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx: { params: { id: string } }) => {
  const { s } = await requireManagedEvent(ctx.params.id);
  await limit(req, "event-search", 60, 90, s.profileId);
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return json({ members: await searchMembers(q) });
});
