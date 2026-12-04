import { notFound } from "next/navigation";
import { canOrganize, listAttendance, loadManagedEvent } from "@/lib/events";
import { requirePageSession } from "@/lib/page-auth";
import { EventManager } from "./event-manager";

export const metadata = { title: "Manage event" };
export const dynamic = "force-dynamic";

export default async function ManageEventPage({ params }: { params: { id: string } }) {
  const s = await requirePageSession();
  if (!(await canOrganize(s))) notFound();
  const event = await loadManagedEvent(s, params.id).catch(() => null);
  if (!event) notFound();
  const initial = await listAttendance(event.id);
  return <EventManager event={event} initial={initial} />;
}
