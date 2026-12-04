import Link from "next/link";
import { QrCode } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/header";

export const metadata = { title: "HackID check-in code" };

// This is where a normal phone camera lands when it scans a check-in QR. The code itself lives in the
// URL #fragment, which the browser never sends to the server, and this page deliberately ignores it.
export default function CheckinExplainer() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-xl px-5 pb-16 pt-10 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-raised text-red"><QrCode size={30} aria-hidden /></span>
        <h1 className="mt-6 text-3xl font-bold tracking-tight">This is a HackID check-in code</h1>
        <p className="mt-3 text-sub">It only works in the event organizer&apos;s HackID scanner, once, for about a minute. There&apos;s nothing to do with it here.</p>
        <p className="mt-6"><Link href="/dashboard/checkin" className="font-semibold text-red">Show my own check-in code</Link></p>
      </main>
      <SiteFooter />
    </>
  );
}
