import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { canOrganize, listManagedEvents } from "@/lib/events";
import { requirePageSession } from "@/lib/page-auth";
import { EventForm } from "./event-form";

export const metadata = { title: "Events" };

const tone = { draft: "bg-raised text-sub", open: "bg-green/15 text-green", closed: "bg-raised text-sub" } as const;

export default async function EventsPage() {
  const s = await requirePageSession();
  if (!(await canOrganize(s))) notFound();
  const events = await listManagedEvents(s);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Events</h1>
        <p className="mt-1 max-w-xl text-sub">Create an event, open check-in, and scan members&apos; HackID codes at the door.</p>
      </div>
      <Panel><EventForm /></Panel>
      {events.length === 0 ? (
        <Panel className="text-center text-sub">No events yet. Create your first one above.</Panel>
      ) : (
        <ul className="grid gap-3">
          {events.map((e) => (
            <li key={e.id}>
              <Link href={`/dashboard/events/${e.id}`} className="flex items-center justify-between gap-4 rounded-card bg-surface p-5 shadow-card transition-transform hover:-translate-y-0.5 focus-visible:outline-red">
                <div className="flex min-w-0 items-center gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-raised text-red"><CalendarDays size={20} aria-hidden /></span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{e.title}</div>
                    <div className="truncate text-sm text-sub">{new Date(e.starts_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}{e.location ? ` · ${e.location}` : ""}</div>
                  </div>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${tone[e.status]}`}>{e.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
