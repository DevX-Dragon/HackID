"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, IdCard, LayoutDashboard, LogOut, Settings, Shield, Paintbrush } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Overview", Icon: LayoutDashboard },
  { href: "/dashboard/id", label: "My ID", Icon: IdCard },
  { href: "/dashboard/customize", label: "Customize", Icon: Paintbrush },
  { href: "/dashboard/settings", label: "Profile", Icon: Settings }
];

export function DashboardNav({ isAdmin, isOrganizer }: { isAdmin: boolean; isOrganizer: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const base = isOrganizer ? [...items, { href: "/dashboard/events", label: "Events", Icon: CalendarDays }] : items;
  const all = isAdmin ? [...base, { href: "/admin", label: "Admin", Icon: Shield }] : base;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <nav aria-label="Dashboard" className="fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-full bg-surface p-1.5 shadow-float lg:static lg:mt-8 lg:flex-col lg:gap-1 lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none">
        {all.map(({ href, label, Icon }) => {
          const active = href === "/dashboard" ? path === href : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-full px-4 py-2 text-[11px] font-semibold lg:flex-row lg:gap-3 lg:rounded-ctl lg:px-4 lg:py-3 lg:text-[15px]",
                active ? "bg-red text-white" : "text-sub hover:bg-raised hover:text-ink"
              )}
            >
              <Icon size={20} aria-hidden />
              {label}
            </Link>
          );
        })}
        <button onClick={logout} className="hidden items-center gap-3 rounded-ctl px-4 py-3 text-[15px] font-semibold text-sub hover:bg-raised hover:text-ink lg:flex">
          <LogOut size={20} aria-hidden /> Sign out
        </button>
      </nav>
    </>
  );
}
