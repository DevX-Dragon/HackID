import { requirePageSession } from "@/lib/page-auth";
import { CheckinCode } from "./checkin-code";

export const metadata = { title: "Check-in code" };

export default async function CheckinPage() {
  await requirePageSession();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Check-in code</h1>
        <p className="mt-1 max-w-xl text-sub">Show this to an event organizer. It contains no personal information, changes every minute, and works only once.</p>
      </div>
      <CheckinCode />
    </div>
  );
}
