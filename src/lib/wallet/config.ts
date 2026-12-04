import { appUrl } from "../env";

/**
 * Apple Wallet configuration. Everything is read from environment variables; nothing is hardcoded and
 * no secret ever reaches the browser. The feature is OFF unless WALLET_ENABLED=true AND every
 * credential below is present, so merging this code changes nothing for users.
 */
const REQUIRED = [
  "APPLE_PASS_TYPE_ID",
  "APPLE_TEAM_ID",
  "APPLE_PASS_CERT_BASE64",
  "APPLE_PASS_KEY_BASE64",
  "APPLE_WWDR_CERT_BASE64",
  "WALLET_AUTH_SECRET"
] as const;

export function walletStatus() {
  const missing = REQUIRED.filter((k) => !process.env[k]?.trim());
  const secret = process.env.WALLET_AUTH_SECRET ?? "";
  const problems: string[] = [];
  if (secret && secret.length < 32) problems.push("WALLET_AUTH_SECRET must be at least 32 characters");
  return {
    switchedOn: process.env.WALLET_ENABLED === "true",
    configured: missing.length === 0 && problems.length === 0,
    missing: [...missing],
    problems
  };
}

export function walletEnabled(): boolean {
  const s = walletStatus();
  return s.switchedOn && s.configured;
}

export function passTypeId() {
  return process.env.APPLE_PASS_TYPE_ID!;
}

export function walletCerts() {
  const b64 = (k: string) => Buffer.from(process.env[k]!, "base64");
  return {
    wwdr: b64("APPLE_WWDR_CERT_BASE64"),
    signerCert: b64("APPLE_PASS_CERT_BASE64"),
    signerKey: b64("APPLE_PASS_KEY_BASE64"),
    signerKeyPassphrase: process.env.APPLE_PASS_KEY_PASSPHRASE || undefined
  };
}

/** Apple only accepts https web service URLs, so update support is skipped on http://localhost. */
export function webServiceBase(): string | null {
  const base = appUrl();
  return base.startsWith("https://") ? `${base}/api/wallet` : null;
}

export const ORG_NAME = process.env.WALLET_ORG_NAME?.trim() || "HackID";
