import { getCardData } from "@/lib/members";
import { requirePageSession } from "@/lib/page-auth";
import { Studio } from "./studio";

export const metadata = { title: "Customize" };

export default async function CustomizePage() {
  const s = await requirePageSession();
  const card = await getCardData(s.profileId);
  return <Studio initial={card} />;
}
