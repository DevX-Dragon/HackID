import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { safeEqual } from "@/lib/crypto";
import { appUrl, isConfigured } from "@/lib/env";
import { accessExpiry, exchangeCode, fetchIdentity, verifyIdToken } from "@/lib/hca";
import { upsertFromIdentity } from "@/lib/members";
import { clearOAuthState, readOAuthState } from "@/lib/oauth-state";
import { limit } from "@/lib/api";
import { createSession } from "@/lib/session";

export const dynamic = "force-dynamic";

function fail(code: string) {
  clearOAuthState();
  return NextResponse.redirect(`${appUrl()}/login?error=${code}`);
}

export const GET = route(async (req) => {
  if (!isConfigured()) return fail("not_configured");
  await limit(req, "auth-callback", 60, 20);
  const url = new URL(req.url);
  const saved = readOAuthState();
  if (url.searchParams.get("error")) return fail(url.searchParams.get("error") === "access_denied" ? "access_denied" : "provider_error");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!saved || !code || !state || !safeEqual(state, saved.state)) return fail("invalid_state");

  try {
    const tokens = await exchangeCode(code, saved.verifier);
    if (!tokens.id_token) return fail("invalid_token");
    const claims = await verifyIdToken(tokens.id_token, saved.nonce);
    const identity = await fetchIdentity(tokens.access_token);
    if (claims.sub !== identity.id) return fail("invalid_token");

    const result = await upsertFromIdentity(identity);
    await createSession({
      profileId: result.profileId,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      accessExpiresAt: accessExpiry(tokens),
      userAgent: req.headers.get("user-agent")
    });
    clearOAuthState();

    const notice = result.slackConflict ? "slack_conflict" : result.slackMissing ? "slack_missing" : result.created ? "welcome" : "";
    return NextResponse.redirect(`${appUrl()}/dashboard${notice ? `?notice=${notice}` : ""}`);
  } catch (e) {
    console.error("auth callback failed", e instanceof Error ? e.message : e);
    return fail("exchange_failed");
  }
});
