import Link from "next/link";
import { Search, Sparkles, UserPlus } from "lucide-react";
import { CommunityActivity, Highlights } from "@/components/members/community-activity";
import { MemberCard } from "@/components/members/member-card";
import { SiteFooter, SiteHeader } from "@/components/site/header";
import { Notice } from "@/components/ui/panel";
import { countryList } from "@/lib/countries";
import { isConfigured } from "@/lib/env";
import { getCommunityHighlights, listRecentBadges, listRecentProjects } from "@/lib/community";
import { listFeaturedMembers, listPublicMembers, listRecentMembers } from "@/lib/members";
import { membersQuerySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";
export const metadata = { title: "Explore members" };

export default async function Explore({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const clean = Object.fromEntries(Object.entries(searchParams).filter(([, v]) => v));
  const parsed = membersQuerySchema.safeParse(clean);
  const query = parsed.success ? parsed.data : { page: 1 };
  const configured = isConfigured();
  const result = configured ? await listPublicMembers(query as any).catch(() => null) : null;
  // Featured / recent only on the plain landing view (no search, filters or page > 1).
  const landing = configured && Object.keys(clean).length === 0;
  const [featured, recent, projects, badges, highlights] = landing
    ? await Promise.all([
        listFeaturedMembers(6).catch(() => []),
        listRecentMembers(6).catch(() => []),
        listRecentProjects(6).catch(() => []),
        listRecentBadges(8).catch(() => []),
        getCommunityHighlights().catch(() => null)
      ])
    : [[], [], [], [], null];
  const countries = countryList();
  const pages = result ? Math.ceil(result.total / result.pageSize) : 0;
  const page = (query as any).page as number;
  const href = (n: number) => {
    const sp = new URLSearchParams(clean as Record<string, string>);
    sp.set("page", String(n));
    return `/explore?${sp}`;
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 pb-10 pt-4">
        <h1 className="text-4xl font-bold tracking-tight">Explore members</h1>
        <p className="mt-2 text-sub">Only members who chose to make their profile public appear here.</p>

        {highlights && <Highlights h={highlights} />}

        <form className="mt-7 grid gap-3 rounded-card bg-surface p-4 shadow-card sm:grid-cols-[2fr_1.2fr_1fr_1fr_auto]" role="search">
          <label className="relative">
            <span className="sr-only">Search by name, username or HackID</span>
            <Search size={18} className="pointer-events-none absolute left-4 top-3.5 text-sub" aria-hidden />
            <input name="q" defaultValue={searchParams.q} placeholder="Search name, username or HackID" className="h-11 w-full rounded-ctl border border-line bg-bg pl-11 pr-4" />
          </label>
          <select name="country" defaultValue={searchParams.country ?? ""} aria-label="Country" className="h-11 rounded-ctl border border-line bg-bg px-3">
            <option value="">All countries</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          <input name="skill" defaultValue={searchParams.skill} placeholder="Skill" aria-label="Skill" className="h-11 rounded-ctl border border-line bg-bg px-4" />
          <input name="interest" defaultValue={searchParams.interest} placeholder="Interest" aria-label="Interest" className="h-11 rounded-ctl border border-line bg-bg px-4" />
          <button className="h-11 rounded-full bg-red px-6 font-semibold text-white">Search</button>
        </form>

        {featured.length > 0 && (
          <section className="mt-10" aria-labelledby="featured-heading">
            <h2 id="featured-heading" className="flex items-center gap-2 text-2xl font-bold tracking-tight"><Sparkles size={20} className="text-red" aria-hidden /> Featured builders</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((m) => <li key={m.username}><MemberCard m={m} featured /></li>)}
            </ul>
          </section>
        )}
        {recent.length > 0 && (
          <section className="mt-10" aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="flex items-center gap-2 text-2xl font-bold tracking-tight"><UserPlus size={20} className="text-red" aria-hidden /> Recently joined</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((m) => <li key={m.username}><MemberCard m={m} /></li>)}
            </ul>
          </section>
        )}

        <CommunityActivity projects={projects} badges={badges} />

        <div className="mt-10">
          {landing && result && result.members.length > 0 && <h2 className="mb-4 text-2xl font-bold tracking-tight">All members</h2>}
          {!configured && <Notice tone="warn" title="Configuration required">Connect Supabase to list members.</Notice>}
          {configured && !result && <Notice tone="error" title="Couldn't load members">Try again in a moment.</Notice>}
          {result && result.members.length === 0 && (
            <div className="rounded-card bg-surface p-10 text-center shadow-card">
              <h2 className="text-xl font-semibold">No members match yet</h2>
              <p className="mt-1 text-sub">Try fewer filters, or turn on your own public profile in Profile settings.</p>
            </div>
          )}
          {result && result.members.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {result.members.map((m) => <li key={m.username}><MemberCard m={m} /></li>)}
            </ul>
          )}
          {pages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Pagination">
              {page > 1 && <Link href={href(page - 1)} className="font-semibold text-red">Previous</Link>}
              <span className="text-sm text-sub">Page {page} of {pages}</span>
              {page < pages && <Link href={href(page + 1)} className="font-semibold text-red">Next</Link>}
            </nav>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
