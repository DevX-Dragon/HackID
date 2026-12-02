import { cookies } from "next/headers";
import { safeEqual, sign } from "./crypto";
import { cookieOptions } from "./session";

const COOKIE = "hid_oauth";
const TTL = 600;

export interface OAuthState {
  state: string;
  nonce: string;
  verifier?: string;
  exp: number;
}

export function saveOAuthState(value: Omit<OAuthState, "exp">) {
  const body = Buffer.from(JSON.stringify({ ...value, exp: Date.now() + TTL * 1000 })).toString("base64url");
  cookies().set(COOKIE, `${body}.${sign(body)}`, { ...cookieOptions(TTL), path: "/api/auth" });
}

export function readOAuthState(): OAuthState | null {
  const raw = cookies().get(COOKIE)?.value;
  if (!raw) return null;
  const [body, mac] = raw.split(".");
  if (!body || !mac || !safeEqual(mac, sign(body))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as OAuthState;
    return parsed.exp > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

export function clearOAuthState() {
  cookies().set(COOKIE, "", { ...cookieOptions(0), path: "/api/auth" });
}
