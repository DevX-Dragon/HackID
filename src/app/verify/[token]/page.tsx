import { Info } from "lucide-react";
import type { Metadata } from "next";
import { VerificationBadge, statusStyle } from "@/components/card/verification-badge";
import { Logo } from "@/components/logo";
import { isConfigured } from "@/lib/env";
import { lookupByToken } from "@/lib/verification";
import { formatDate, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Verify a HackID", robots: { index: false, follow: false } };

const explain = {
  verified: "Hack Club Auth reports this account as verified.",
  pending: "This member has submitted verification and Hack Club is still reviewing it.",
  not_verified: "Hack Club Auth does not report this account as verified.",
  revoked: "This HackID has been revoked by a HackID administrator and should not be trusted."
} as const;

export default async function VerifyPage({ params }: { params: { token: string } }) {
  const r = isConfigured() ? await lookupByToken(params.token).catch(() => null) : null;

  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center gap-6 px-5 py-10">
      <Logo />
      {!r ? (
        <div className="rounded-card bg-surface p-8 shadow-float">
          <h1 className="text-2xl font-bold">No HackID found</h1>
          <p className="mt-2 text-sub">This code doesn&apos;t match any HackID. It may have been mistyped or is no longer valid.</p>
        </div>
      ) : (
        <div className="rounded-card bg-surface p-8 shadow-float">
          <div className="flex items-center gap-4">
            {r.avatarUrl ? (
              <img src={r.avatarUrl} alt="" className="h-20 w-20 rounded-3xl object-cover" />
            ) : (
              <div className="grid h-20 w-20 place-items-center rounded-3xl bg-raised text-2xl font-bold text-sub">{initials(r.displayName)}</div>
            )}
            <div className="min-w-0">
              <h1 className="break-words text-2xl font-bold">{r.displayName}</h1>
              <p className="font-mono text-sm font-semibold text-sub">{r.hackid}</p>
            </div>
          </div>
          <div className="mt-6 rounded-ctl p-5" style={{ background: `${statusStyle[r.status].color}14` }}>
            <VerificationBadge status={r.status} size="lg" />
            <p className="mt-3">{explain[r.status]}</p>
          </div>
          <dl className="mt-6 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-sub">Source</dt><dd className="font-medium">Hack Club Auth</dd></div>
            <div className="flex justify-between"><dt className="text-sub">Last synced</dt><dd className="font-medium">{formatDate(r.lastSyncedAt)}</dd></div>
          </dl>
        </div>
      )}
      <p className="flex gap-2 text-xs text-sub">
        <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
        HackID shows the verification status reported by Hack Club Auth when it was last synced. It is a community-built project and is not itself an official Hack Club-issued credential.
      </p>
    </main>
  );
}
