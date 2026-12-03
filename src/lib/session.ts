import { cookies } from "next/headers";
import { randomToken, sha256, sign, safeEqual, encrypt, decrypt } from "./crypto";
import { db } from "./db";
import { isProd } from "./env";
import { refreshTokens, accessExpiry, HcaError } from "./hca";
import { memo } from "./memo";
import type { SessionUser } from "@/types";

export const SESSION_COOKIE = "hid_session";
const SESSION_DAYS = 14;

export function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds
  };
}

export async function createSession(params: {
  profileId: string;
  accessToken: string;
  refreshToken?: string;
  accessExpiresAt: Date;
  userAgent?: string | null;
}) {
  const raw = randomToken(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400 * 1000);
  const { error } = await db()
    .from("sessions")
    .insert({
      token_hash: sha256(raw),
      profile_id: params.profileId,
      access_token_enc: encrypt(params.accessToken),
      refresh_token_enc: params.refreshToken ? encrypt(params.refreshToken) : null,
      access_expires_at: params.accessExpiresAt.toISOString(),
      expires_at: expires.toISOString(),
      user_agent: params.userAgent?.slice(0, 200) ?? null
    });
  if (error) throw new Error(`session insert: ${error.message}`);
  cookies().set(SESSION_COOKIE, `${raw}.${sign(raw)}`, cookieOptions(SESSION_DAYS * 86400));
}

function readCookie(): string | null {
  const value = cookies().get(SESSION_COOKIE)?.value;
  if (!value) return null;
  const [raw, mac] = value.split(".");
  if (!raw || !mac || !safeEqual(mac, sign(raw))) return null;
  return raw;
}

const loadSession = memo(async (raw: string): Promise<(SessionUser & { sessionId: string }) | null> => {
  const { data: row } = await db()
    .from("sessions")
    .select("id, profile_id, expires_at")
    .eq("token_hash", sha256(raw))
    .maybeSingle();
  if (!row || new Date(row.expires_at) < new Date()) return null;
  const { data: admin } = await db().from("admin_users").select("role").eq("profile_id", row.profile_id).maybeSingle();
  return {
    sessionId: row.id,
    profileId: row.profile_id,
    isAdmin: !!admin,
    adminRole: (admin?.role as "moderator" | "admin" | undefined) ?? null
  };
});

export async function getSession(): Promise<(SessionUser & { sessionId: string }) | null> {
  const raw = readCookie();
  if (!raw) return null;
  return loadSession(raw);
}

export async function destroySession() {
  const raw = readCookie();
  if (raw) await db().from("sessions").delete().eq("token_hash", sha256(raw));
  cookies().set(SESSION_COOKIE, "", cookieOptions(0));
}

export async function destroyAllSessions(profileId: string) {
  await db().from("sessions").delete().eq("profile_id", profileId);
}

export async function getValidAccessToken(sessionId: string): Promise<string | null> {
  const { data: row } = await db()
    .from("sessions")
    .select("access_token_enc, refresh_token_enc, access_expires_at")
    .eq("id", sessionId)
    .maybeSingle();
  if (!row?.access_token_enc) return null;
  const stillValid = row.access_expires_at && new Date(row.access_expires_at).getTime() - Date.now() > 60_000;
  if (stillValid) return decrypt(row.access_token_enc);
  if (!row.refresh_token_enc) return null;
  try {
    const tokens = await refreshTokens(decrypt(row.refresh_token_enc));
    await db()
      .from("sessions")
      .update({
        access_token_enc: encrypt(tokens.access_token),
        refresh_token_enc: tokens.refresh_token ? encrypt(tokens.refresh_token) : row.refresh_token_enc,
        access_expires_at: accessExpiry(tokens).toISOString()
      })
      .eq("id", sessionId);
    return tokens.access_token;
  } catch (e) {
    if (e instanceof HcaError) return null;
    throw e;
  }
}
