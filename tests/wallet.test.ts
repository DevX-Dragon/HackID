import { afterEach, beforeEach, describe, expect, it } from "vitest";
import forge from "node-forge";
import { passColors } from "@/lib/wallet/palette";
import { authTokenFor, isAuthorized, isValidDeviceId, isValidPushToken } from "@/lib/wallet/service";
import { describePass, type PassData } from "@/lib/wallet/pass";
import { walletEnabled, walletStatus } from "@/lib/wallet/config";

const SECRET = "x".repeat(40);
const env = { ...process.env };
beforeEach(() => { process.env.WALLET_AUTH_SECRET = SECRET; });
afterEach(() => { process.env = { ...env }; });

const data: PassData = {
  serial: "11111111-2222-4333-8444-555555555555",
  displayName: "Ada Lovelace",
  username: "ada",
  hackid: "HC-2026-000042",
  memberSince: "2026-03-01T00:00:00Z",
  verification: "verified",
  isPublic: true,
  card: { template: "classic", theme: "light", accent_color: "#ec3750", visibility_settings: { country: false, member_since: true, username: true } },
  verifyUrl: "https://hack-id.vercel.app/verify/abc"
};
const opts = { teamId: "ABCDE12345", passTypeId: "pass.org.example.hackid", webServiceBase: "https://hack-id.vercel.app/api/wallet", authToken: "tok".repeat(8), appUrl: "https://hack-id.vercel.app" };

describe("feature switch", () => {
  it("is off by default and needs every credential", () => {
    for (const k of Object.keys(process.env)) if (/^(WALLET_|APPLE_)/.test(k)) delete process.env[k];
    expect(walletEnabled()).toBe(false);
    process.env.WALLET_ENABLED = "true";
    expect(walletEnabled()).toBe(false);
    expect(walletStatus().missing).toContain("APPLE_PASS_CERT_BASE64");
    Object.assign(process.env, { APPLE_PASS_TYPE_ID: "pass.x", APPLE_TEAM_ID: "T", APPLE_PASS_CERT_BASE64: "a", APPLE_PASS_KEY_BASE64: "b", APPLE_WWDR_CERT_BASE64: "c", WALLET_AUTH_SECRET: SECRET });
    expect(walletEnabled()).toBe(true);
    process.env.WALLET_ENABLED = "false";
    expect(walletEnabled()).toBe(false);
  });
  it("rejects a short auth secret", () => {
    Object.assign(process.env, { WALLET_ENABLED: "true", APPLE_PASS_TYPE_ID: "p", APPLE_TEAM_ID: "T", APPLE_PASS_CERT_BASE64: "a", APPLE_PASS_KEY_BASE64: "b", APPLE_WWDR_CERT_BASE64: "c", WALLET_AUTH_SECRET: "short" });
    expect(walletEnabled()).toBe(false);
  });
});

describe("pass auth", () => {
  it("accepts only the right token for the right serial", () => {
    const t = authTokenFor(data.serial);
    expect(t.length).toBeGreaterThanOrEqual(16);
    expect(isAuthorized(data.serial, `ApplePass ${t}`)).toBe(true);
    expect(isAuthorized("other-serial", `ApplePass ${t}`)).toBe(false);
    for (const bad of [null, "", t, `Bearer ${t}`, "ApplePass ", "ApplePass nope"]) expect(isAuthorized(data.serial, bad)).toBe(false);
  });
  it("validates device ids and push tokens", () => {
    expect(isValidPushToken("a".repeat(64))).toBe(true);
    for (const bad of ["", "zz", "../x", "a".repeat(300), 5]) expect(isValidPushToken(bad as any)).toBe(false);
    expect(isValidDeviceId("abc123_-.")).toBe(true);
    expect(isValidDeviceId("a/b")).toBe(false);
  });
});

describe("pass content", () => {
  it("has the keys Wallet requires and a QR barcode", () => {
    const d = describePass(data, opts);
    expect(d.props).toMatchObject({ serialNumber: data.serial, passTypeIdentifier: opts.passTypeId, teamIdentifier: "ABCDE12345", organizationName: "HackID", sharingProhibited: true });
    expect(String(d.props.description).length).toBeGreaterThan(0);
    expect(d.props.webServiceURL).toBe("https://hack-id.vercel.app/api/wallet");
    expect(String(d.props.authenticationToken).length).toBeGreaterThanOrEqual(16);
    expect(d.barcode).toMatchObject({ format: "PKBarcodeFormatQR", message: data.verifyUrl });
    expect(d.primary[0].value).toBe("Ada Lovelace");
    expect(d.secondary[0].value).toBe("HC-2026-000042");
    expect(d.props.voided).toBeUndefined();
  });
  it("omits web service fields without https, and voids revoked passes", () => {
    const d = describePass({ ...data, verification: "revoked" }, { ...opts, webServiceBase: null });
    expect(d.props.webServiceURL).toBeUndefined();
    expect(d.props.authenticationToken).toBeUndefined();
    expect(d.props.voided).toBe(true);
    expect(d.header[0].value).toBe("Revoked");
  });
  it("respects the card's visibility choices and never includes contact details", () => {
    const d = describePass({ ...data, isPublic: false, card: { ...data.card, visibility_settings: { country: false, member_since: false, username: false } } }, opts);
    expect(d.secondary.map((f) => f.key)).toEqual(["hackid"]);
    expect(d.auxiliary).toHaveLength(0);
    const all = JSON.stringify(d);
    expect(all).not.toMatch(/email|slack/i);
    expect(d.back.map((f) => f.key)).not.toContain("profile");
  });
  it("uses rgb() colours Wallet accepts for every template", () => {
    for (const template of ["classic", "developer", "minimal", "creative"] as const)
      for (const theme of ["light", "dark"] as const)
        for (const v of Object.values(passColors({ template, theme, accent_color: "#338eda" }))) expect(v).toMatch(/^rgb\(\d{1,3}, \d{1,3}, \d{1,3}\)$/);
  });
});

describe("signed pkpass", () => {
  it("builds a signed bundle with manifest and signature", async () => {
    const keys = forge.pki.rsa.generateKeyPair(1024);
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = "01";
    cert.validity.notBefore = new Date(Date.now() - 86400000);
    cert.validity.notAfter = new Date(Date.now() + 86400000);
    const attrs = [{ name: "commonName", value: "Test" }];
    cert.setSubject(attrs);
    cert.setIssuer(attrs);
    cert.sign(keys.privateKey, forge.md.sha256.create());
    const pem = { cert: Buffer.from(forge.pki.certificateToPem(cert)), key: Buffer.from(forge.pki.privateKeyToPem(keys.privateKey)) };
    Object.assign(process.env, {
      WALLET_ENABLED: "true", APPLE_PASS_TYPE_ID: opts.passTypeId, APPLE_TEAM_ID: "ABCDE12345", WALLET_AUTH_SECRET: SECRET,
      APPLE_PASS_CERT_BASE64: pem.cert.toString("base64"), APPLE_PASS_KEY_BASE64: pem.key.toString("base64"), APPLE_WWDR_CERT_BASE64: pem.cert.toString("base64")
    });
    const { PKPass } = await import("passkit-generator");
    const { walletCerts } = await import("@/lib/wallet/config");
    const { walletImages } = await import("@/lib/wallet/assets");
    const d = describePass(data, opts);
    const pass = new PKPass(await walletImages(), walletCerts(), d.props as any);
    pass.type = "generic";
    pass.primaryFields.push(...d.primary);
    pass.setBarcodes(d.barcode);
    const buf = pass.getAsBuffer();
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    const text = buf.toString("latin1");
    for (const name of ["pass.json", "manifest.json", "signature", "icon.png", "icon@2x.png", "logo.png"]) expect(text).toContain(name);
  }, 30_000);
});
