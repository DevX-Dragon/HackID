import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { linkButtonClass } from "@/components/ui/button";
import { isConfigured } from "@/lib/env";
import { getSession } from "@/lib/session";

export async function SiteHeader() {
  let signedIn = false;
  if (isConfigured()) {
    try {
      signedIn = !!(await getSession());
    } catch {
      signedIn = false;
    }
  }
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
      <Logo />
      <nav className="flex items-center gap-2 sm:gap-5">
        <Link href="/explore" className="hidden px-2 text-[15px] font-medium text-sub hover:text-ink sm:block">
          Explore
        </Link>
        <ThemeToggle />
        {signedIn ? (
          <Link href="/dashboard" className={linkButtonClass("primary", "sm")}>
            Dashboard
          </Link>
        ) : (
          <Link href="/login" className={linkButtonClass("primary", "sm")}>
            Sign in
          </Link>
        )}
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto max-w-6xl px-5 pb-14 pt-10 text-sm text-sub">
      <div className="flex flex-col justify-between gap-6 border-t border-line pt-8 sm:flex-row">
        <p className="max-w-xl">
          HackID is a community-built project. It is not operated by Hack Club, and HackID cards are not official Hack Club, school or government credentials.
          Hack Club and its flag are trademarks of The Hack Foundation.
        </p>
        <div className="flex gap-5">
          <Link href="/explore" className="hover:text-ink">Explore</Link>
          <a href="https://hackclub.com" className="hover:text-ink" rel="noreferrer">hackclub.com</a>
          <a href="https://auth.hackclub.com/docs/privacy" className="hover:text-ink" rel="noreferrer">Hack Club Auth privacy</a>
        </div>
      </div>
    </footer>
  );
}
