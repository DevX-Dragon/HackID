import http2 from "node:http2";
import { passTypeId, walletCerts } from "./config";

/**
 * Tell Wallet "something changed". Apple's requirements: HTTP/2 to the production APNs host, authenticated
 * with the SAME certificate and key that signs the passes, topic = the pass type identifier, and an empty
 * JSON dictionary as the payload. (Sandbox APNs doesn't deliver Wallet pushes.)
 * Returns the push tokens APNs says are dead so the caller can delete those registrations.
 */
export async function sendPassPush(pushTokens: string[]): Promise<{ gone: string[] }> {
  const tokens = [...new Set(pushTokens)].filter((t) => /^[0-9a-f]{32,200}$/i.test(t)).slice(0, 200);
  const gone: string[] = [];
  if (!tokens.length) return { gone };
  const { signerCert, signerKey, signerKeyPassphrase } = walletCerts();
  const client = http2.connect("https://api.push.apple.com", { cert: signerCert, key: signerKey, passphrase: signerKeyPassphrase });
  client.on("error", () => {});
  client.setTimeout(10_000, () => client.destroy());
  try {
    await Promise.all(
      tokens.map(
        (token) =>
          new Promise<void>((resolve) => {
            const req = client.request({
              ":method": "POST",
              ":path": `/3/device/${token}`,
              "apns-topic": passTypeId(),
              "apns-push-type": "alert",
              "content-type": "application/json"
            });
            let status = 0;
            req.on("response", (h) => (status = Number(h[":status"] ?? 0)));
            req.on("error", () => resolve());
            req.on("close", () => {
              if (status === 410 || status === 400) gone.push(token);
              resolve();
            });
            req.setTimeout(8_000, () => req.close());
            req.end("{}");
            req.resume();
          })
      )
    );
  } finally {
    client.close();
  }
  return { gone };
}
