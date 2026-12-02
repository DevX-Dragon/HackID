import { json, limit, parseBody, requireSession, route } from "@/lib/api";
import { updateCard } from "@/lib/members";
import { cardPatchSchema } from "@/lib/schemas";

export const PATCH = route(async (req) => {
  const s = await requireSession();
  await limit(req, "card-update", 60, 60, s.profileId);
  const patch = await parseBody(req, cardPatchSchema);
  await updateCard(s.profileId, patch);
  return json({ ok: true });
});
