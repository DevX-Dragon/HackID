import { createHmac, randomUUID } from "node:crypto";
import { safeEqual } from "../crypto";
import { db } from "../db";
import { passTypeId, walletEnabled } from "./config";
import { sendPassPush } from "./push";

const PUSH_TOKEN_RE = /^[0-9a-f]{32,200}$/i;
const DEVICE_RE = /^[\w.-]{1,128}$/;

export const isValidPushToken = (t: unknown): t is string => typeof t === "string" && PUSH_TOKEN_RE.test(t);
export const isValidDeviceId = (t: string) => DEVICE_RE.test(t);

/**
 * The per-pass authenticationToken embedded in pass.json. It's an HMAC of the serial number, so nothing
 * needs storing and a leaked token only unlocks that one pass's update feed.
 */
export function authTokenFor(serial: string): string {
  return createHmac("sha256", process.env.WALLET_AUTH_SECRET!).update(`hackid-wallet:${serial}`).digest("base64url");
}

export function isAuthorized(serial: string, header: string | null): boolean {
  const m = /^ApplePass (\S+)$/.exec(header ?? "");
  return !!m && safeEqual(m[1], authTokenFor(serial));
}

export const updateTag = (iso: string) => String(Date.parse(iso));

export async function getOrCreateSerial(profileId: string): Promise<{ serial: string; updated_at: string }> {
  const read = async () => (await db().from("wallet_passes").select("serial_number, updated_at").eq("profile_id", profileId).maybeSingle()).data;
  let row = await read();
  if (!row) {
    await db().from("wallet_passes").insert({ profile_id: profileId, serial_number: randomUUID() });
    row = await read();
  }
  if (!row) throw new Error("wallet pass could not be created");
  return { serial: row.serial_number as string, updated_at: row.updated_at as string };
}

export async function getPassBySerial(serial: string) {
  const { data } = await db().from("wallet_passes").select("profile_id, serial_number, updated_at").eq("serial_number", serial).maybeSingle();
  return data as { profile_id: string; serial_number: string; updated_at: string } | null;
}

export async function registerDevice(serial: string, deviceId: string, pushToken: string): Promise<"created" | "exists"> {
  const { data: existing } = await db().from("wallet_registrations").select("id, push_token").eq("serial_number", serial).eq("device_library_identifier", deviceId).maybeSingle();
  if (existing) {
    if (existing.push_token !== pushToken) await db().from("wallet_registrations").update({ push_token: pushToken }).eq("id", existing.id);
    return "exists";
  }
  const { error } = await db().from("wallet_registrations").insert({ serial_number: serial, device_library_identifier: deviceId, push_token: pushToken });
  if (error && error.code !== "23505") throw new Error(error.message);
  return error ? "exists" : "created";
}

export async function unregisterDevice(serial: string, deviceId: string) {
  await db().from("wallet_registrations").delete().eq("serial_number", serial).eq("device_library_identifier", deviceId);
}

export async function changedSerials(deviceId: string, since: string | null) {
  const { data: regs } = await db().from("wallet_registrations").select("serial_number").eq("device_library_identifier", deviceId);
  const serials = (regs ?? []).map((r: any) => r.serial_number as string);
  if (!serials.length) return null;
  let q = db().from("wallet_passes").select("serial_number, updated_at").in("serial_number", serials);
  const sinceMs = since && /^\d{1,15}$/.test(since) ? Number(since) : null;
  if (sinceMs !== null) q = q.gt("updated_at", new Date(sinceMs).toISOString());
  const { data } = await q;
  if (!data?.length) return null;
  const latest = data.reduce((a: string, r: any) => (r.updated_at > a ? r.updated_at : a), data[0].updated_at as string);
  return { serialNumbers: data.map((r: any) => r.serial_number as string), lastUpdated: updateTag(latest) };
}

/**
 * Call after anything shown on a member's pass changes (name, verification, revocation, card style).
 * No-op unless Wallet is enabled and the member actually has a pass. Never throws: a Wallet problem must
 * not break the action that triggered it. If push fails, devices still refresh the pass when Wallet opens it.
 */
export async function touchWalletPass(profileId: string): Promise<void> {
  if (!walletEnabled()) return;
  try {
    const { data: pass } = await db().from("wallet_passes").update({ updated_at: new Date().toISOString() }).eq("profile_id", profileId).select("serial_number").maybeSingle();
    if (!pass) return;
    const { data: regs } = await db().from("wallet_registrations").select("id, push_token").eq("serial_number", pass.serial_number);
    if (!regs?.length) return;
    const { gone } = await sendPassPush(regs.map((r: any) => r.push_token as string));
    if (gone.length) await db().from("wallet_registrations").delete().in("push_token", gone);
  } catch (e) {
    console.error("wallet touch failed", e);
  }
}

export const matchesPassType = (id: string) => id === passTypeId();
