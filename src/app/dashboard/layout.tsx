import { canOrganize } from "@/lib/events";
import { requirePageSession } from "@/lib/page-auth";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { DashboardNav } from "./nav";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const s = await requirePageSession();
  const organizer = await canOrganize(s).catch(() => false);
  return (
    <div className="mx-auto max-w-6xl px-5 pb-28 pt-5 lg:grid lg:grid-cols-[220px_1fr] lg:gap-10 lg:pb-12">
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="flex items-center justify-between lg:block">
          <Logo href="/dashboard" />
          <div className="lg:hidden"><ThemeToggle /></div>
        </div>
        <DashboardNav isAdmin={s.isAdmin} isOrganizer={organizer} />
        <div className="mt-8 hidden lg:block"><ThemeToggle /></div>
      </aside>
      <main className="mt-6 min-w-0 lg:mt-0">{children}</main>
    </div>
  );
}
