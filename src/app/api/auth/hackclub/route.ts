import { NextResponse } from "next/server";
import { limit, route } from "@/lib/api";
import { pkcePair, randomToken } from "@/lib/crypto";
import { appUrl, isConfigured, usePkce } from "@/lib/env";
import { buildAuthorizeUrl } from "@/lib/hca";
import { saveOAuthState } from "@/lib/oauth-state";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  if (!isConfigured()) return NextResponse.redirect(`${appUrl()}/login?error=not_configured`);
  await limit(req, "auth-start", 60, 20);
  const state = randomToken(24);
  const nonce = randomToken(24);
  const pkce = usePkce() ? pkcePair() : undefined;
  saveOAuthState({ state, nonce, verifier: pkce?.verifier });
  return NextResponse.redirect(buildAuthorizeUrl({ state, nonce, challenge: pkce?.challenge }));
});
