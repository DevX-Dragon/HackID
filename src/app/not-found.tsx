import Link from "next/link";
import { SiteHeader } from "@/components/site/header";
import { linkButtonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-md px-5 py-24 text-center">
        <h1 className="text-5xl font-bold tracking-tight">Not found</h1>
        <p className="mt-3 text-sub">That page doesn&apos;t exist, or it isn&apos;t public.</p>
        <Link href="/" className={linkButtonClass("primary", "md", "mt-8")}>Back to home</Link>
      </main>
    </>
  );
}
