# HackID

A community-built digital identity card for Hack Club members. HackID is not operated by Hack Club, and its cards are not official Hack Club, school or government credentials.

Members sign in with Hack Club Auth, receive a unique HackID, customize a card, and share a public profile and a QR code that links to a live verification page.

## What is real and what isn't

- Sign-in, name, email, Slack ID and verification status come from Hack Club Auth (`/oauth/authorize`, `/oauth/token`, `/api/v1/me`).
- The Slack ID is an account link from Hack Club Auth. HackID does not check live Slack workspace membership.
- Hack Club Auth does not share location with community apps, so country is self-declared.
- Nothing is simulated. Without credentials, the app shows a "configuration required" state.

## Stack

Next.js 14 (App Router), TypeScript, Tailwind, Supabase (Postgres and Storage), Zod, jose, qrcode, sharp, html-to-image. Deploys to Vercel with no separate server.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Generate secrets:

```bash
openssl rand -base64 48   # SESSION_SECRET
openssl rand -base64 48   # ENCRYPTION_KEY
```

## 1. Supabase

1. Create a project at supabase.com.
2. Open the SQL editor and run `supabase/migrations/0001_init.sql`. It creates all tables, the HackID sequence, row level security, the rate limit function and the public `avatars` storage bucket.
3. From Project Settings > API copy the project URL, the anon key and the service role key into `.env.local`.

The service role key is used only in server code. Row level security is enabled on every table and the anon and authenticated roles have no table grants, so the browser cannot read or write identity data directly.

## 2. Hack Club Auth

1. Go to https://auth.hackclub.com/developer/apps and create an app.
2. Register the redirect URIs:
   - Local: `http://localhost:3000/api/auth/hackclub/callback`
   - Production: `https://your-domain.com/api/auth/hackclub/callback`
3. Select the scopes `openid profile email name slack_id verification_status`. These are the only scopes community apps may request.
4. Copy the client ID and secret into `HCA_CLIENT_ID` and `HCA_CLIENT_SECRET`, and set `HCA_REDIRECT_URI` to the exact URI above.

Community apps show a stronger consent warning until Hack Club promotes the app. The flow uses state, PKCE (S256) and a nonce checked against the RS256-signed ID token. If Hack Club Auth ever rejects PKCE, set `HCA_USE_PKCE=false`.

## 3. Vercel

1. Push the repo to GitHub and import it in Vercel.
2. Add every variable from `.env.example` under Project Settings > Environment Variables. Set `NEXT_PUBLIC_APP_URL` and `HCA_REDIRECT_URI` to your production domain.
3. Deploy, then add the production callback URL in Hack Club Auth.

## 4. First admin

Admins are never self-assigned. After signing in once, run in the Supabase SQL editor:

```sql
insert into admin_users (profile_id, role)
select id, 'admin' from profiles where username = 'your-username';
```

Roles: `admin` can revoke or restore a HackID; `moderator` can hide profiles and review reports. Nobody can edit the status Hack Club reports.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `HCA_CLIENT_ID`, `HCA_CLIENT_SECRET` | Hack Club Auth app credentials (server only) |
| `HCA_REDIRECT_URI` | Must match the registered callback exactly |
| `NEXT_PUBLIC_APP_URL` | Public base URL, used in QR codes and CSRF checks |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only database access |
| `SESSION_SECRET` | Signs the session cookie |
| `ENCRYPTION_KEY` | AES-256-GCM key for stored tokens and QR tokens |
| `HCA_USE_PKCE` | `false` disables PKCE |

## Security model

- Sessions are opaque random tokens in an HttpOnly, SameSite=Lax, Secure (production) cookie. Only the SHA-256 hash is stored.
- Hack Club tokens never reach the browser. Access and refresh tokens are stored AES-256-GCM encrypted, and refresh tokens are rotated on use.
- Mutating routes require a same-origin `Origin` header.
- Every endpoint validates input with Zod and is rate limited through Postgres.
- `hackclub_identity_id`, `slack_id`, HackID and verification status are only written by server code from Hack Club's responses. Profile and card schemas are strict and reject those fields.
- QR codes hold a random 32-byte token. The database stores its hash, plus an encrypted copy so the owner can redisplay the QR. The verify page reads live status.
- Avatars are re-encoded to 512px WebP with sharp, so uploaded files are never served as-is.
- Profiles are private until the member opts in. Email is never returned by public endpoints.

## API

| Route | Notes |
| --- | --- |
| `GET /api/auth/hackclub`, `GET /api/auth/hackclub/callback` | OAuth start and callback |
| `POST /api/auth/logout`, `GET /api/auth/session` | |
| `GET /api/me`, `PATCH /api/me/profile`, `GET /api/me/id`, `PATCH /api/me/card` | |
| `POST/DELETE /api/me/avatar`, `POST /api/me/projects`, `DELETE /api/me/projects/[id]` | |
| `GET /api/verification/status`, `POST /api/verification/refresh`, `GET /api/verify/[token]` | |
| `GET /api/members`, `GET /api/members/[username]`, `POST /api/members/[username]/report` | |
| `GET /api/admin/members`, `POST /api/admin/members/[id]/verification`, `POST /api/admin/members/[id]/visibility`, `GET /api/admin/reports`, `PATCH /api/admin/reports/[id]` | Admin only; 404 for everyone else |

Business logic lives in `src/lib` with no React imports, so a future mobile app can reuse the same API.

## Verification sync

Hack Club Auth only reports status for a signed-in user. HackID syncs on every sign-in and when a member presses Refresh on the dashboard. There is no background sync because community apps cannot query other users' status.

## Tests

```bash
npm test
```

Unit tests cover crypto, validation, the Hack Club client, CSRF and error handling. Database tests (duplicate prevention, concurrent HackID uniqueness, Slack conflicts, stable IDs) run against a real Supabase project when you set `TEST_SUPABASE_URL` and `TEST_SUPABASE_SERVICE_ROLE_KEY` to a throwaway project.

## Brand assets

Phantom Sans and the Hack Club flag and icon come from https://github.com/hackclub/assets and https://hackclub.com/brand. Use them unmodified and review the brand guidelines before launching publicly. Default avatars come from the third-party Cachet service (`cachet.dunkirk.sh`) using the member's Slack ID.

## Not in the MVP

Native apps, Apple and Google Wallet, NFC, event check-ins, connections and achievements.
