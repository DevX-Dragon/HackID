import { json, limit, parseBody, route } from "@/lib/api";
import { checkInByCode, requireManagedEvent } from "@/lib/events";
import { checkInSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export const POST = route(async (req, ctx: { params: { id: string } }) => {
  const { s, event } = await requireManagedEvent(ctx.params.id);
  await limit(req, "event-checkin", 60, 120, s.profileId);
  const { code } = await parseBody(req, checkInSchema);
  return json({ result: await checkInByCode(event, s.profileId, code) });
});
