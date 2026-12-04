# Apple Wallet setup

HackID can issue a signed `.pkpass` so members can add their card to Apple Wallet. The code is built and
tested but **stays completely off** until you set `WALLET_ENABLED=true` *and* every credential below exists.
While it's off: no button is shown, `/api/wallet/*` returns 404, and nothing else changes.

## What you need from Apple
1. An Apple Developer Program membership (US$99/year; nonprofits registered as an *organization* can request a
   fee waiver). A free Apple Account can't create Pass Type IDs.
2. A **Pass Type ID** (Certificates, Identifiers & Profiles → Identifiers → Pass Type IDs), e.g. `pass.org.example.hackid`.
3. A **Pass Type ID certificate** for it, plus the private key you generated for its CSR.
4. Apple's **WWDR intermediate certificate** (G4, from https://www.apple.com/certificateauthority/). Use G4 for
   certificates created after Jan 27 2022; older ones may need G1.
5. Your 10-character **Team ID** (Membership details).

## Create the certificate (once)
```bash
# 1. Key + CSR. Keep pass.key private.
openssl req -new -newkey rsa:2048 -nodes -keyout pass.key -out pass.csr -subj "/CN=HackID Pass"
# 2. Upload pass.csr when creating the certificate for your Pass Type ID, download pass.cer
# 3. Convert to PEM
openssl x509 -inform der -in pass.cer -out pass.pem
openssl x509 -inform der -in AppleWWDRCAG4.cer -out wwdr.pem
```
If you protect the key with a passphrase, set `APPLE_PASS_KEY_PASSPHRASE`.

## Environment variables
| Variable | Value |
|---|---|
| `WALLET_ENABLED` | `true` to switch the feature on (default off) |
| `APPLE_PASS_TYPE_ID` | e.g. `pass.org.example.hackid` |
| `APPLE_TEAM_ID` | 10-character Team ID |
| `APPLE_PASS_CERT_BASE64` | `base64 -w0 pass.pem` |
| `APPLE_PASS_KEY_BASE64` | `base64 -w0 pass.key` |
| `APPLE_PASS_KEY_PASSPHRASE` | only if the key has one |
| `APPLE_WWDR_CERT_BASE64` | `base64 -w0 wwdr.pem` |
| `WALLET_AUTH_SECRET` | 32+ random characters (`openssl rand -base64 32`). Signs per-pass update tokens. |
| `WALLET_ORG_NAME` | optional, default `HackID` |

Set these only in your hosting provider's secret store (e.g. Vercel project settings), never in the repo.
Then run migration `0005_wallet.sql` and redeploy.

## Behaviour
- **Button:** "Add to Apple Wallet" appears on **My ID** for Apple devices only.
- **Pass:** generic pass with name, status, HackID, member since and username (only what the member shows on
  their card), the card's colours, and a QR code that is the same public verification link as the web card.
  No email, Slack ID or country is included. `sharingProhibited` is set.
- **Check-in:** the event check-in code rotates every minute, so it can't be a static pass barcode. The pass's
  back links to `/dashboard/checkin`, which shows the live code.
- **Updates:** the pass registers with `/api/wallet/v1/...` (the PassKit web service). Name, status, card style
  and revocation changes bump the pass and push an update. **Revoked members' passes are re-issued as voided.**
- **Per-pass tokens:** `authenticationToken` is an HMAC of the serial using `WALLET_AUTH_SECRET`; nothing secret is
  stored. Rotating `WALLET_AUTH_SECRET` invalidates every installed pass's update feed (they'd need re-adding).
- **Push:** uses HTTP/2 to production APNs with the pass certificate, topic = Pass Type ID, empty payload. Pass
  update pushes don't work in Apple's sandbox. If push ever fails, Wallet still refreshes passes when opened.

## Before you flip it on
1. Add a pass to your own iPhone and confirm it opens, shows the right colours, and the QR scans to the verify page.
2. Change your display name and check the installed pass updates.
3. Revoke a test member and confirm their installed pass becomes voided.
4. Use Apple's official "Add to Apple Wallet" badge artwork and follow Apple's guidelines before a public launch.
5. Certificates expire (about yearly). Set a reminder to renew and update the env vars.
