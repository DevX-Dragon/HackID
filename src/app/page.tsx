import Link from "next/link";
import { Lock, Palette, QrCode, Users } from "lucide-react";
import { IdCard } from "@/components/card/id-card";
import { CardFrame } from "@/components/card/card-frame";
import { HeroCard } from "@/components/site/hero-card";
import { SiteFooter, SiteHeader } from "@/components/site/header";
import { linkButtonClass } from "@/components/ui/button";
import { sampleCard } from "@/lib/sample";
import type { CardTemplate } from "@/types";

export const dynamic = "force-dynamic";

const faqs = [
  ["Is HackID an official Hack Club service?", "No. HackID is built by the community. It uses Hack Club Auth to sign you in, but Hack Club does not operate it and your card is not an official Hack Club, school or government ID."],
  ["What does Verified mean on my card?", "It mirrors the verification status Hack Club Auth reports for your account. HackID never decides who is verified, and no design option can change the badge."],
  ["Does HackID know I'm in the Hack Club Slack?", "HackID links the Slack ID that Hack Club Auth gives us. That is an account link, not a live check that you currently belong to the workspace."],
  ["What can other people see?", "Nothing until you make your profile public. You choose each field. Your email and sign-in tokens are never shown, and your Slack ID stays private unless you switch it on."],
  ["What does the QR code contain?", "A random link to a verification page. It holds no personal data, and it shows the live status, so an old screenshot can't make anyone look verified."]
];

const steps = [
  ["Sign in with Hack Club", "Hack Club Auth tells us who you are and which Slack account is yours. No new password."],
  ["Get your HackID", "You receive a unique number like HC-2026-000042 that never changes."],
  ["Make the card yours", "Pick a template, an accent color and what to show. Share it or download a PNG."]
];

export default async function Home() {
  const sample = await sampleCard();
  const templates: { id: CardTemplate; name: string; note: string; accent: string; theme: "light" | "dark" }[] = [
    { id: "classic", name: "Classic", note: "A traditional student ID.", accent: "#ec3750", theme: "light" },
    { id: "developer", name: "Developer", note: "Dark, grid-paper, monospaced.", accent: "#33d6a6", theme: "dark" },
    { id: "minimal", name: "Minimal", note: "Quiet and professional.", accent: "#338eda", theme: "light" },
    { id: "creative", name: "Creative", note: "Loud, colorful, yours.", accent: "#a633d6", theme: "dark" }
  ];

  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 lg:grid-cols-[1fr_1.1fr] lg:pt-16">
          <div>
            <h1 className="text-[44px] font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-[68px]">
              Your Hack Club identity, reimagined.
            </h1>
            <p className="mt-6 max-w-md text-xl text-sub">One identity. Your community. A card that&apos;s completely yours.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/login" className={linkButtonClass("primary", "lg")}>Get your HackID</Link>
              <a href="#how" className={linkButtonClass("secondary", "lg")}>Explore the experience</a>
            </div>
            <p className="mt-6 max-w-md text-sm text-sub">
              Community-built. Not an official Hack Club credential. Try the card on the right — it&apos;s a sample.
            </p>
          </div>
          <HeroCard data={sample} />
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20">
          <h2 className="max-w-xl text-4xl font-bold tracking-tight">How HackID works</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map(([title, body], i) => (
              <li key={title} className="rounded-card bg-surface p-7 shadow-card">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-red text-lg font-bold text-white">{i + 1}</div>
                <h3 className="mt-5 text-xl font-semibold">{title}</h3>
                <p className="mt-2 text-sub">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="flex items-end justify-between gap-6">
            <h2 className="max-w-lg text-4xl font-bold tracking-tight">Four starting points. Endless ways to change them.</h2>
            <Palette className="hidden text-red sm:block" size={40} aria-hidden />
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {templates.map((t) => (
              <div key={t.id}>
                <CardFrame>
                  <IdCard data={sample} settings={{ ...sample.settings, template: t.id, accent_color: t.accent, theme: t.theme }} />
                </CardFrame>
                <div className="mt-3 flex items-baseline gap-3">
                  <h3 className="text-lg font-semibold">{t.name}</h3>
                  <p className="text-sub">{t.note}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-card bg-surface p-8 shadow-card">
              <Lock className="text-green" size={32} aria-hidden />
              <h2 className="mt-5 text-3xl font-bold tracking-tight">Locked: what Hack Club tells us</h2>
              <p className="mt-3 text-sub">
                Your HackID number, your linked Slack account and your verification status come from Hack Club Auth. You can&apos;t edit them, and neither can an admin. The verification badge looks the same on every template.
              </p>
            </div>
            <div className="rounded-card bg-red p-8 text-white shadow-card">
              <Palette size={32} aria-hidden />
              <h2 className="mt-5 text-3xl font-bold tracking-tight">Yours: how you present it</h2>
              <p className="mt-3 text-white/85">
                Template, colors, layout, photo, bio, skills, projects and what is visible to others. All of it is your call.
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-start gap-4 rounded-card bg-surface p-8 shadow-card">
            <QrCode className="mt-1 shrink-0 text-blue" size={32} aria-hidden />
            <p className="text-lg">
              Every card carries a QR code to a live verification page. It shows the status Hack Club Auth last reported, so a screenshot of an old card can&apos;t make an unverified account look verified.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-card bg-ink p-10 text-bg sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <Users className="mt-1 shrink-0 text-cyan" size={32} aria-hidden />
              <div>
                <h2 className="text-3xl font-bold tracking-tight">Find other members</h2>
                <p className="mt-2 max-w-md text-bg/75">Browse members who chose to be public. Filter by country, skills and interests.</p>
              </div>
            </div>
            <Link href="/explore" className={linkButtonClass("primary", "lg", "shrink-0")}>Browse the community</Link>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 py-20">
          <h2 className="text-4xl font-bold tracking-tight">Questions</h2>
          <div className="mt-8 divide-y divide-line rounded-card bg-surface shadow-card">
            {faqs.map(([q, a]) => (
              <details key={q} className="group p-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                  {q}
                  <span className="text-red transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 text-sub">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
