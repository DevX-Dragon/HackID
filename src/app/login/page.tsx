import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { Notice } from "@/components/ui/panel";
import { isConfigured, missingConfig } from "@/lib/env";
import { getSession } from "@/lib/session";
import { LoginButton } from "./login-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

const errors: Record<string, [string, string]> = {
  access_denied: ["Authorization was declined", "HackID needs your Hack Club name, Slack ID and verification status to make your card. Try again and approve the request."],
  invalid_state: ["That sign-in link expired", "Start again from the button below. Sign-in links only work for 10 minutes in the same browser."],
  invalid_token: ["We couldn't confirm your identity", "Hack Club Auth returned a response that didn't check out. Try signing in again."],
  exchange_failed: ["Sign-in didn't finish", "Something went wrong while talking to Hack Club Auth. Try again in a moment."],
  provider_error: ["Hack Club Auth reported a problem", "Try again, and if it keeps happening, check that the app's redirect URL is registered correctly."],
  not_configured: ["Sign-in isn't set up yet", "The server is missing its Hack Club Auth or database settings."],
  session_expired: ["Your session expired", "Sign in again to keep going."]
};

export default async function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  const configured = isConfigured();
  if (configured && (await getSession().catch(() => null))) redirect("/dashboard");
  const err = searchParams.error ? errors[searchParams.error] ?? errors.exchange_failed : null;
  const missing = missingConfig();

  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center gap-6 px-5 py-12">
      <Logo />
      <div className="rounded-card bg-surface p-8 shadow-float">
        <h1 className="text-3xl font-bold tracking-tight">Welcome to HackID</h1>
        <p className="mt-2 text-sub">Sign in with your Hack Club account. We never see your password.</p>

        <div className="mt-6 space-y-4">
          {err && <Notice tone="error" title={err[0]}>{err[1]}</Notice>}
          {!configured && (
            <Notice tone="warn" title="Configuration required">
              Set these environment variables, then restart: {missing.join(", ")}. See the README for setup steps.
            </Notice>
          )}
          <LoginButton disabled={!configured} />
          <p className="text-xs text-sub">
            HackID asks for your name, email, Slack ID and verification status. Your email is never shown to others. HackID is community-built and not operated by Hack Club.
          </p>
        </div>
      </div>
      <Link href="/" className="text-center text-sm font-medium text-sub hover:text-ink">Back to home</Link>
    </main>
  );
}
