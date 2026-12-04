import { notFound } from "next/navigation";
import { canOrganize, loadManagedEvent } from "@/lib/events";
import { requirePageSession } from "@/lib/page-auth";
import { Scanner } from "./scanner";

export const metadata = { title: "Scan check-ins" };
export const dynamic = "force-dynamic";

export default async function ScanPage({ params }: { params: { id: string } }) {
  const s = await requirePageSession();
  if (!(await canOrganize(s))) notFound();
  const event = await loadManagedEvent(s, params.id).catch(() => null);
  if (!event) notFound();
  return <Scanner eventId={event.id} title={event.title} status={event.status} />;
}
