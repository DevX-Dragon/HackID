import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { isConfigured } from "@/lib/env";
import { AdminConsole } from "./console";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!isConfigured()) notFound();
  const s = await getSession().catch(() => null);
  if (!s?.isAdmin) notFound();
  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <AdminConsole role={s.adminRole!} />
    </main>
  );
}
