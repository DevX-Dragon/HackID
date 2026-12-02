import { json, requireSession, route } from "@/lib/api";
import { getCardData } from "@/lib/members";
import { appUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const s = await requireSession();
  const card = await getCardData(s.profileId);
  return json({ card, publicUrl: `${appUrl()}/u/${card.username}` });
});
