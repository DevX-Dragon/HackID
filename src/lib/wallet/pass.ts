import { PKPass } from "passkit-generator";
import { appUrl } from "../env";
import { db } from "../db";
import { tokenFromEnc, verifyUrl } from "../verification";
import { ORG_NAME, passTypeId, walletCerts, webServiceBase } from "./config";
import { walletImages } from "./assets";
import { passColors } from "./palette";
import { authTokenFor, getOrCreateSerial } from "./service";
import type { CardSettings, VerificationDisplay } from "@/types";

export interface PassData {
  serial: string;
  displayName: string;
  username: string;
  hackid: string;
  memberSince: string;
  verification: VerificationDisplay;
  isPublic: boolean;
  card: Pick<CardSettings, "template" | "theme" | "accent_color" | "visibility_settings">;
  verifyUrl: string;
}

const STATUS: Record<VerificationDisplay, string> = { verified: "Verified", pending: "Pending", not_verified: "Not verified", revoked: "Revoked" };

/**
 * Pure description of the pass (no I/O, no secrets besides the per-pass auth token), so it can be unit tested.
 * Deliberately excludes email, Slack ID, country and anything the member hasn't chosen to show on their card.
 */
export function describePass(d: PassData, opts: { teamId: string; passTypeId: string; webServiceBase: string | null; authToken: string; appUrl: string }) {
  const vis = d.card.visibility_settings;
  const props: Record<string, unknown> = {
    serialNumber: d.serial,
    description: "HackID membership card",
    organizationName: ORG_NAME,
    passTypeIdentifier: opts.passTypeId,
    teamIdentifier: opts.teamId,
    logoText: "HackID",
    ...passColors(d.card),
    sharingProhibited: true,
    ...(d.verification === "revoked" ? { voided: true } : {})
  };
  if (opts.webServiceBase) {
    props.webServiceURL = opts.webServiceBase;
    props.authenticationToken = opts.authToken;
  }

  const secondary = [{ key: "hackid", label: "HACKID", value: d.hackid }];
  if (vis.member_since) secondary.push({ key: "since", label: "MEMBER SINCE", value: new Date(d.memberSince).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }) });
  const auxiliary = vis.username ? [{ key: "username", label: "USERNAME", value: `@${d.username}` }] : [];

  const back = [
    { key: "verify", label: "Verify this ID", value: d.verifyUrl },
    { key: "checkin", label: "Event check-in code", value: `${opts.appUrl}/dashboard/checkin` },
    ...(d.isPublic ? [{ key: "profile", label: "Public profile", value: `${opts.appUrl}/u/${d.username}` }] : []),
    { key: "about", label: "About", value: "Community-built. Not an official Hack Club credential." }
  ];

  return {
    props,
    header: [{ key: "status", label: "STATUS", value: STATUS[d.verification] }],
    primary: [{ key: "name", label: "MEMBER", value: d.displayName }],
    secondary,
    auxiliary,
    back,
    barcode: { message: d.verifyUrl, format: "PKBarcodeFormatQR" as const, messageEncoding: "iso-8859-1", altText: d.hackid }
  };
}

export async function loadPassData(profileId: string): Promise<PassData> {
  const [profile, membership, record, card, pub, { serial }] = await Promise.all([
    db().from("profiles").select("display_name, username").eq("id", profileId).single(),
    db().from("memberships").select("hackid, member_since").eq("profile_id", profileId).single(),
    db().from("verification_records").select("verification_status, verification_token_enc").eq("profile_id", profileId).single(),
    db().from("card_customizations").select("template, theme, accent_color, visibility_settings").eq("profile_id", profileId).single(),
    db().from("public_profiles").select("is_public").eq("profile_id", profileId).single(),
    getOrCreateSerial(profileId)
  ]);
  for (const r of [profile, membership, record, card, pub]) if (r.error || !r.data) throw new Error("wallet: member data missing");
  return {
    serial,
    displayName: profile.data!.display_name,
    username: profile.data!.username,
    hackid: membership.data!.hackid,
    memberSince: membership.data!.member_since,
    verification: record.data!.verification_status as VerificationDisplay,
    isPublic: !!pub.data!.is_public,
    card: card.data as PassData["card"],
    verifyUrl: verifyUrl(tokenFromEnc(record.data!.verification_token_enc))
  };
}

export async function generatePkpass(profileId: string): Promise<{ buffer: Buffer; serial: string; verification: VerificationDisplay }> {
  const data = await loadPassData(profileId);
  const desc = describePass(data, { teamId: process.env.APPLE_TEAM_ID!, passTypeId: passTypeId(), webServiceBase: webServiceBase(), authToken: authTokenFor(data.serial), appUrl: appUrl() });
  const pass = new PKPass(await walletImages(), walletCerts(), desc.props as any);
  pass.type = "generic";
  pass.headerFields.push(...desc.header);
  pass.primaryFields.push(...desc.primary);
  pass.secondaryFields.push(...desc.secondary);
  pass.auxiliaryFields.push(...desc.auxiliary);
  pass.backFields.push(...desc.back);
  pass.setBarcodes(desc.barcode);
  return { buffer: pass.getAsBuffer(), serial: data.serial, verification: data.verification };
}
