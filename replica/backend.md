# Backend

Supabase (Postgres + Auth + Realtime + Edge Functions + pg_cron), **self-hosted on a cloud with a data centre in Saudi Arabia** (architecture.md). Everything lives in `replica/app/supabase/`.

| what | where |
| --- | --- |
| migrations (run in file-name order) | `supabase/migrations/2026121700000{1..4}_*.sql` |
| tests (throwaway Postgres 16, 41 checks + seed) | `bash supabase/tests/run.sh` |
| Edge Functions (Deno) | `supabase/functions/send-alerts`, `supabase/functions/revenuecat-webhook` |
| function logic, unit-tested | `supabase/functions/_shared/*.ts` → `npm test` (vitest) |
| app data layer | `src/data/supabaseData.ts` (used when `EXPO_PUBLIC_SUPABASE_URL` is set), else `src/data/fakeData.ts` |
| dev seed | `supabase/seed.sql` |
| env names | `.env.example` (app), `supabase/functions/.env.example` (server) |

## What you create (Claude does not create accounts or handle keys)

1. **The server inside the Kingdom.** A cloud account with a region in Saudi Arabia, and self-hosted Supabase on it (Supabase's self-hosting guide, Docker Compose). Which provider and which certification you need is still the open question from architecture.md: confirm before choosing.
2. **Run the migrations** on that database (`supabase db push` against it, or `psql -f` each file in order). They need the extensions `pgcrypto` and `pg_cron` (both ship with the Supabase Postgres image).
3. **Auth settings** in Supabase: enable Email OTP; set the email template to show the 6-digit `{{ .Token }}`; set the SMTP sender to your own domain; set rate limits (below).
4. **Resend** (or another provider): verify your sending domain (SPF, DKIM, DMARC), create an API key → `RESEND_API_KEY`, `EMAIL_FROM`.
5. **RevenueCat**: a project, connect App Store Connect and Google Play, create the `premium` (and `family`) entitlements, add a webhook to `https://<your-host>/functions/v1/revenuecat-webhook` with an Authorization header `Bearer <REVENUECAT_WEBHOOK_SECRET>`. Use **sandbox** purchases until /replica-deploy.
6. **Push**: an Expo account (for EAS builds and the push service in development). Before launch: APNs key and FCM service account for direct sending (see "Not done").
7. **Secrets**: `supabase secrets set --env-file supabase/functions/.env`, then deploy the two functions.
8. **Schedule send-alerts** every minute: pg_cron + pg_net calling the function with the `x-cron-secret` header, or an external scheduler inside the Kingdom.
9. **Backups**: turn on daily backups and point-in-time recovery for the database, and **test a restore** once. Self-hosted means you own this.
10. App: put `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `replica/app/.env.local`.

## Auth

- **Email + 6-digit code** (Supabase Auth OTP), no passwords. The sign-up trigger `handle_new_user` creates the account row and the "self" profile with the name, time zone and language sent at sign-up.
- **Sign in with Apple / Google**: not wired yet. Apple requires Sign in with Apple if Google sign-in is offered (guideline 4.8). Needs your Apple Services ID and Google OAuth client.
- **Sessions**: on mobile the Supabase client keeps the session in AsyncStorage and refreshes it. (The skill's "http-only cookies" applies to the web; there is no web app yet.) Sign out everywhere: `auth.signOut({ scope: 'global' })`, not exposed in the UI yet.
- **Roles**: per profile: owner, manager, medfriend (alerts only or full view). One function answers "can this user do this": `can_access_profile(profile, 'read'|'write')`, used by every RLS policy.
- **Account deletion that deletes**: `delete_my_account()` removes the auth user and every owned row by cascade; tested. In the app: More → حذف الحساب (two taps).
- **Export**: `export_my_data()` returns everything as JSON. Not in the UI yet.

## Database

- RLS on all 13 tables. Tested with three users: owner, alerts-only caregiver, stranger (`supabase/tests/10_backend_test.sql`).
- Doses are written through `log_dose()`, which upserts on the slot `(schedule_id, scheduled_at)`, so a dose the server materialised and one logged offline on a phone end up as one row. Clients cannot set `missed`; only the server does.
- Jobs (pg_cron, `20261217000003_cron.sql`): `materialise_doses` hourly, `detect_missed` every 5 min, `refill_low` hourly, `expire_invites` daily. All idempotent (tested).
- Time zones: `zoned_to_utc()` in SQL uses the same gap and overlap rules as the app (`src/domain/time.ts`); both are tested on the same cases.
- Audit: every write to medications, doses and memberships goes to `audit_log`.
- Migration 6 (`20261217000006_retention.sql`): `purge_old()` daily. It deletes sent alerts after 90 days, closed invites after 30 days and audit rows after 365 days, matching section «مدة الاحتفاظ» of `legal/privacy-policy.md`. Consent: `requestCode` stores `consent_version` and `consented_at` in the new user's metadata.
- Migration 5 (`20261217000005_edit_meds.sql`): editing a schedule or pausing a medication drops its future untouched `pending` rows, so `detect_missed` never alerts about a dose that is no longer planned (bug B05). `list_members()` lets the owner see caregiver names without opening `app_users` to reads.

## Payments

RevenueCat → `subscriptions` (architecture.md: App Store / Google Play in-app purchase, not Stripe, for digital features inside the app).
- Webhook checks the Authorization header (constant-time), validates the body with zod, ignores duplicates by event id and events older than the stored one, and returns 200 for events it does not store so RevenueCat stops retrying.
- Subscription status lives in the database; the app must read it from there, never trust the client.
- **Not done**: the paywall screen and `react-native-purchases` in the app (needs a development build and your RevenueCat keys). Cancelling is through the store's own subscription settings, which is one tap and what Apple and Google require.

## Email and alerts

- `outbound_alerts` is the queue; `send-alerts` sends it: push (Expo push service for now), email (Resend). Retries with backoff 2, 4, 8, 16 min, then `dead` after 5 attempts (the dead-letter log). Refill reminders wait for 09:00-21:00 in the recipient's zone; missed-dose alerts go at any time.
- **No health data in any push or email**: the text names the patient only, never the drug or a reading (alertMessage tests).
- SMS: not implemented (a "could"; needs a Saudi SMS provider and a registered sender ID).

## Integrations

| integration | API | scopes / review | status |
| --- | --- | --- | --- |
| Apple Push (APNs) | official, token-based (.p8 key) | none | via Expo push in dev; direct APNs before launch |
| Firebase Cloud Messaging | HTTP v1 | service account | via Expo push in dev; direct FCM before launch |
| RevenueCat | webhooks + SDK | App Store / Play review of the in-app products | webhook done, SDK not yet |
| Resend | REST | domain verification | done (needs your key) |
| Apple HealthKit | on-device | App Review checks the HealthKit use and privacy text; no ads use (5.1.3) | not started (should) |
| Health Connect (Android) | on-device | Google Play health-apps declaration | not started (should) |

## Security checklist

- [x] secrets only in env vars; `.env`, `.env*.local`, `supabase/functions/.env` in `.gitignore`; only the anon key in the app bundle
- [x] input validated on the server: SQL check constraints and `log_dose` status checks; zod on the webhook. Rows written straight through PostgREST rely on the check constraints plus RLS
- [x] authorisation on every read and write: RLS, tested with a second and a third user
- [ ] rate limits on auth and anything that sends: invites are limited to 20 a day in SQL; **set the Supabase Auth OTP / email rate limits in its config** (your step 3)
- [x] webhooks verify their secret (RevenueCat); send-alerts requires `x-cron-secret`
- [x] uploads: none yet (avatars come later, with size/type limits and a separate bucket)
- [x] no user data in URLs or logs: the app uses ids only; function errors stored without payloads. Check your reverse proxy's access logs
- [x] dependencies audited: `zod` high advisory fixed (4.6.7). **7 moderate remain**, in Expo's build tooling (`minimatch` via `@expo/fingerprint`) and in `react-native-svg` (`css-what` / `css-select`, parsing CSS inside SVGs; we render only our own icons). No fix without an Expo major upgrade; recheck on the next SDK
- [ ] privacy policy lists every processor: the cloud host (inside KSA), Resend, Apple and Google (push, in-app purchase), RevenueCat, Expo (push in dev), and Sentry if added. To write in /replica-launch

## Not done, honestly

- Not run against a real Supabase: no Docker here and no account. The SQL was tested on plain Postgres 16 with a stand-in for `auth.users` / `auth.uid()`; the Edge Functions were type-checked with Deno and their logic unit-tested, not deployed.
- Push token registration in the app (`register_device` exists in SQL; the app needs an EAS project id to get a token).
- Sign in with Apple / Google, paywall, HealthKit, sign out everywhere. (Export button: done, «تنزيل نسخة من بياناتي».)
- Direct APNs / FCM sender to replace the Expo push service.
