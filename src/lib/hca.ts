import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { mustEnv } from "./env";

export const HCA_BASE = "https://auth.hackclub.com";
export const HCA_SCOPES = ["openid", "profile", "email", "name", "slack_id", "verification_status"];

export const providerStatusSchema = z.enum(["needs_submission", "pending", "verified", "ineligible"]);
export type ProviderStatus = z.infer<typeof providerStatusSchema>;

const meSchema = z
  .object({
    identity: z
      .object({
        id: z.string().min(1),
        first_name: z.string().nullish(),
        last_name: z.string().nullish(),
        primary_email: z.string().nullish(),
        slack_id: z.string().nullish(),
        verification_status: providerStatusSchema.nullish()
      })
      .passthrough(),
    scopes: z.array(z.string()).optional()
  })
  .passthrough();

export type HcaIdentity = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  slackId: string | null;
  verificationStatus: ProviderStatus | null;
  scopes: string[];
};

const tokenSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string(),
  expires_in: z.number().optional(),
  refresh_token: z.string().optional(),
  id_token: z.string().optional(),
  scope: z.string().optional()
});

export type HcaTokens = z.infer<typeof tokenSchema>;

export class HcaError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

export function buildAuthorizeUrl(params: { state: string; nonce: string; challenge?: string }) {
  const url = new URL(`${HCA_BASE}/oauth/authorize`);
  url.searchParams.set("client_id", mustEnv("HCA_CLIENT_ID"));
  url.searchParams.set("redirect_uri", mustEnv("HCA_REDIRECT_URI"));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", HCA_SCOPES.join(" "));
  url.searchParams.set("state", params.state);
  url.searchParams.set("nonce", params.nonce);
  if (params.challenge) {
    url.searchParams.set("code_challenge", params.challenge);
    url.searchParams.set("code_challenge_method", "S256");
  }
  return url.toString();
}

async function postToken(body: Record<string, string>): Promise<HcaTokens> {
  const res = await fetch(`${HCA_BASE}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_id: mustEnv("HCA_CLIENT_ID"),
      client_secret: mustEnv("HCA_CLIENT_SECRET"),
      ...body
    }),
    cache: "no-store"
  });
  if (!res.ok) throw new HcaError("Token request was rejected", res.status);
  const parsed = tokenSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new HcaError("Unexpected token response");
  return parsed.data;
}

export function exchangeCode(code: string, verifier?: string) {
  return postToken({
    grant_type: "authorization_code",
    code,
    redirect_uri: mustEnv("HCA_REDIRECT_URI"),
    ...(verifier ? { code_verifier: verifier } : {})
  });
}

export function refreshTokens(refreshToken: string) {
  return postToken({ grant_type: "refresh_token", refresh_token: refreshToken });
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

export async function verifyIdToken(idToken: string, nonce: string) {
  jwks ??= createRemoteJWKSet(new URL(`${HCA_BASE}/oauth/discovery/keys`));
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: HCA_BASE,
    audience: mustEnv("HCA_CLIENT_ID")
  });
  if (payload.nonce !== nonce) throw new HcaError("ID token nonce mismatch");
  return payload;
}

export async function fetchIdentity(accessToken: string): Promise<HcaIdentity> {
  const res = await fetch(`${HCA_BASE}/api/v1/me`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
    cache: "no-store"
  });
  if (!res.ok) throw new HcaError("Identity request was rejected", res.status);
  const parsed = meSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new HcaError("Unexpected identity response");
  const i = parsed.data.identity;
  return {
    id: i.id,
    firstName: i.first_name ?? null,
    lastName: i.last_name ?? null,
    email: i.primary_email ?? null,
    slackId: i.slack_id?.trim() ? i.slack_id.trim() : null,
    verificationStatus: i.verification_status ?? null,
    scopes: parsed.data.scopes ?? []
  };
}

export function accessExpiry(tokens: HcaTokens): Date {
  const seconds = tokens.expires_in ?? 60 * 60 * 24 * 30;
  return new Date(Date.now() + seconds * 1000);
}
