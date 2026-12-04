import { appUrl } from "@/lib/env";
import { getCardData } from "@/lib/members";
import { requirePageSession } from "@/lib/page-auth";
import { walletEnabled } from "@/lib/wallet/config";
import { IdActions } from "./id-actions";

export const metadata = { title: "My ID" };

export default async function IdPage() {
  const s = await requirePageSession();
  const card = await getCardData(s.profileId);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">My ID</h1>
        <p className="mt-1 max-w-xl text-sub">Your number, Slack link and verification badge come from Hack Club Auth and can&apos;t be edited. Everything else is yours to style.</p>
      </div>
      <IdActions card={card} publicUrl={`${appUrl()}/u/${card.username}`} walletEnabled={walletEnabled()} />
    </div>
  );
}
