# Architecture: (name to come, from /replica-brand), a rebuild of Medisafe's core features

For: a commercial product to sell. Mobile-first (iOS + Android). Reminders run on the device.
Sources: `replica/recon.md`, `replica/features.csv`. Schema: `replica/schema.sql` (tested on Postgres 16, see the bottom).

## Stack

| layer | choice | why |
| --- | --- | --- |
| mobile | **Expo (React Native) + TypeScript** | one codebase for iOS and Android; `expo-notifications` for local notifications with action buttons |
| local storage | **expo-sqlite** (+ a sync layer, Drizzle on the device) | the dose log has to work offline; a reminder that waits for the network is a failed reminder |
| web | **Next.js** (landing page + web caregiver dashboard later) | needed for /replica-launch; not in the vertical slice |
| styling | NativeWind (Tailwind) from replica-design's tokens | one source of tokens for mobile and web |
| database | **Postgres on Supabase** | RLS for health data, Realtime for family sync, Edge Functions and pg_cron in one place |
| auth | **Supabase Auth**: Sign in with Apple + Google + email OTP | Apple requires Sign in with Apple if you offer another social sign-in (App Store guideline 4.8) |
| payments | **App Store / Google Play subscriptions via RevenueCat** (not Stripe) | Apple requires in-app purchase for selling digital features inside the app (guideline 3.1.1). Stripe is only for the web later. |
| push | Expo Push → APNs / FCM | Medfriend alerts, and a silent push to re-plan reminders |
| SMS | Twilio (could, later) | SMS alert to a Medfriend with no app; a cost per message, so a premium feature |
| email | Resend | invites, PDF reports, refill reminders |
| jobs | **pg_cron + Supabase Edge Functions** | missed-dose detection and the alert queue live next to the data; no separate server |
| PDF | rendered on the device (`expo-print`) | the health data does not leave the device to a third-party PDF service |
| files | Supabase Storage (avatars only) | |
| monitoring | Sentry (with health data scrubbed from events) | |

One database, no microservices.

**Needs verification before committing to a stack:**
- Supabase and HIPAA: Supabase advertises a BAA on its paid plans with a HIPAA add-on. Check the current price and terms on supabase.com/pricing before signing with any US provider.
- Data residency: if you sell in Saudi Arabia or the Gulf, PDPL and its regulations may require health data to be hosted inside the country. Check what the regulator (SDAIA) currently requires and whether a Supabase region in the Middle East is available, or use a local provider.
- External payment links in the US App Store: Apple's rules changed after the Epic ruling in 2025. Check the current guidelines before bypassing in-app purchase.

## Schema

Tables: **13**. Access: **Postgres RLS on every table** via `can_access_profile(profile_id, 'read'|'write')`, plus `is_profile_owner` / `is_profile_member` to avoid policy recursion.

| table | holds | screens |
| --- | --- | --- |
| app_users | the account (language, time zone) | S20 |
| profiles | the person whose meds are tracked: self or a dependent | S18 |
| profile_members | co-manager (manager) or medfriend + what they see + alert delay and channels | S14, S18 |
| invites | invite link (token hash, 7-day expiry) | S14 |
| medications | the med, strength, form, shape, color, instructions, stock and threshold | S05-S07 |
| schedules | type, local times, days, quantity, dates, tz_mode fixed/local | S07 |
| dose_events | every dose occurrence and its status | S01, S02, S03, S09, S12 |
| refill_events | refills (stock goes up automatically) | S08 |
| measurements | readings, type, unit, source (HealthKit) | S15, S16 |
| devices | push tokens | n/a |
| outbound_alerts | every push/SMS/email sent, with an idempotency key | n/a |
| subscriptions | mirror of the store entitlement (webhook only) | n/a |
| audit_log | who read or changed health data | n/a |

Hard constraints the recon found, enforced in the database:
- **No double-logging a dose**: the unique index `one_dose_per_slot (schedule_id, scheduled_at)`. Two devices in the family cannot create the same dose twice.
- **Idempotent offline writes**: `dose_events.id` is generated on the device; sync is an `upsert` on the id.
- **Stock follows doses**: a trigger subtracts on `taken` and gives back on undo; a refill adds.
- **Medfriend with `alerts_only` visibility does not see the meds or the doses**, only the profile name and the alerts sent to them.
- **Blood pressure needs two values**, a taken dose needs a time, a rescheduled dose needs a new time (check constraints).

## API

Most CRUD goes straight from the app to Supabase under RLS. Anything with a secret, a cross-user permission or an outside send goes through an Edge Function.

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| Supabase Auth | sign up, sign in | anyone | Apple / Google / email OTP | session | F01 |
| POST /fn/bootstrap | create app_users + the self profile on first sign-in | signed in | locale, timezone | profile | F01 |
| table medications (select/insert/update) | list, add, edit, archive | owner, manager | fields | row | F01 |
| table schedules (insert/update) | define the schedule | owner, manager | kind, times, days, tz_mode | row | F01 |
| POST /fn/sync | push local events and pull changes since a cursor | signed in | dose_events[], refills[], measurements[], cursor | changes, new cursor | F02, F03 |
| table dose_events (upsert) | take / skip / reschedule / unscheduled dose | owner, manager | id (from the device), status, actual_at, rescheduled_to | row | F02, F03 |
| table refill_events (insert) | refill | owner, manager | qty_added | row | F04 |
| rpc adherence | adherence % for a period and meds | read on the profile | profile, from, to, meds[] | taken, missed, skipped, pct | F05 |
| GET /fn/report-data | the report data by day (the PDF is rendered on the device) | read on the profile | profile, period, meds | days[] | F05 |
| POST /fn/invites | create an invite link | owner | profile, role | URL (raw token once only) | F06, F08 |
| POST /fn/invites/accept | accept an invite | signed in | token | membership | F06, F08 |
| DELETE table profile_members | remove a member, or leave | owner / the member | id | n/a | F06 |
| table measurements (insert/select) | add / view readings | owner, manager (write), read | type, value(s), unit, time | row | F07 |
| POST /fn/healthkit-import | bulk measurement import with no duplicates (external_id) | owner, manager | samples[] | count | F07 |
| table profiles (insert) | add a dependent | signed in | name, relation | row | F08 |
| POST /fn/devices | register a push token | signed in | token, platform, timezone | n/a | F09 |
| PATCH table app_users / profiles | change the time zone on travel | owner | timezone | n/a | F09 |
| POST /fn/account/delete | delete the account and all its data (GDPR / PDPL) | signed in | confirmation | n/a | n/a |
| GET /fn/account/export | export all your data as JSON | signed in | n/a | file | n/a |

**Webhooks in:** RevenueCat → `/fn/webhooks/revenuecat` (verify the Authorization header, idempotency by `last_event_id`).
**Webhooks out:** none in v1.

**Jobs (pg_cron → Edge Function):**

| job | schedule | does |
| --- | --- | --- |
| materialise_doses | every hour | create `pending` dose_events for the next 48 hours from active schedules, in each schedule's time zone (insert ... on conflict do nothing) |
| detect_missed | every 5 minutes | `pending` doses past `scheduled_at + grace (60 min)` → `missed`; for each medfriend with `alert_delay_minutes` passed → a row in outbound_alerts with key `missed:{dose_id}:{user_id}` |
| send_alerts | every minute | send `queued` alerts (Expo Push / Resend / Twilio) with retries; mark sent / failed |
| refill_low | daily, 09:00 in each profile's zone (hourly run filtered by zone) | stock ≤ threshold → one alert per medication per refill |
| replan_push | on any schedule change, and daily | silent push to the profile's devices so they re-plan local notifications |
| expire_invites | daily | pending invites older than 7 days → expired |

Only official APIs with your own keys: Expo Push, APNs/FCM, RevenueCat, Resend, Twilio, HealthKit / Health Connect. No Medisafe endpoint.

## The parts that bite

- **Time zones and daylight saving:** schedule times are stored as wall-clock time + an IANA zone, never as UTC. `tz_mode='local'` follows the traveller; `'fixed'` keeps the absolute time (for time-critical meds such as insulin or contraceptives, and the user chooses it). A DST change produces a missing hour or a repeated one: a dose at 02:30 on the day the clocks go forward is moved to 03:00 and not dropped. Write tests for this specifically.
- **iOS limit of 64 pending local notifications:** with 4 meds × 3 times a day = 12 a day, you run out in 5 days. The fix: plan a rolling window (e.g. the next 48 hours, up to 60 notifications), re-plan on every app open, background fetch, silent push and edit. Warn the user if the app has not been opened for days (the reminders stop).
- **Notification actions without opening the app:** "Take" from the lock screen writes to the local log; sync later. If the action handler does not get time to run, the dose stays pending and is marked missed by mistake. The grace period before `missed` should be longer than the time sync takes.
- **Idempotency:** dose and measurement ids come from the device; webhooks have an event id; alerts have a unique `idempotency_key`. Every job is safe to run twice.
- **Races:** two family members tapping Take at the same moment → the same id or the same (schedule_id, scheduled_at) → one row. "Last write wins" on status with `updated_at`, and the event is recorded in audit_log.
- **Offline:** the app is fully usable with no network: local reminders, the log, the report from local data. Sync is a delta by cursor.
- **Realtime:** Supabase Realtime on dose_events filtered by profile_id for managers. Do not subscribe an alerts-only medfriend.
- **Deliverability:** invites and reports from a verified domain (SPF/DKIM/DMARC). SMS costs money and has country limits; only as a premium feature, with a monthly cap.
- **Health data privacy (the most important for a product to sell):** RLS on everything, an audit log, encryption at rest (provider) and in transit, no health data in analytics or Sentry, full deletion and export, explicit consent before HealthKit, and a privacy policy that says exactly what is shared with the Medfriend. Apple requires HealthKit data not be used for advertising (guideline 5.1.3).
- **Medical liability:** the app does not give medical advice. A clear disclaimer, and no interactions or dose recommendations in v1. Interaction checks (could) may be regulated as SaMD in some countries; get a legal opinion first.
- **Multi-tenancy:** the tenant is the profile; every query goes through `can_access_profile`.
- **Arabic / RTL:** design right-to-left from day one (I18nManager); times and numbers formatted per locale.

## Build order

1. **Vertical slice (week 1-2)**: sign up → add a med with a daily schedule → a local reminder → Take from the dose card → it shows on Home → adherence % for the week.
   Screens: S20, S05, S07 (minimal), S01, S02, S22, S12 (the number only). Tables: app_users, profiles, medications, schedules, dose_events. Routes: Auth, /fn/bootstrap, upsert dose_events, rpc adherence. Ugly is fine; it proves local notifications + sync + RLS.

2. **Must-haves (weeks 3-6)**: the other schedule types (weekdays, every N days, as needed), the notification action, Skip/Reschedule (S03), automatic missed detection (materialise_doses, detect_missed), med detail and edit/delete (S06), the full report by day (S12), time zones and travel, the rolling local-notification window, offline + /fn/sync, account deletion and export, RLS and audit_log.

3. **Should-haves (weeks 7-11)**: refill + low-stock reminder (S08, refill_events, refill_low), unscheduled dose (S09), PDF report (S13), family profiles (S18), Medfriend invite + missed-dose alert (S14, invites, profile_members, outbound_alerts, send_alerts, devices), measurements + chart + adherence dots (S15, S16), HealthKit / Health Connect sync, pill shape and color, your own reminder sounds, Arabic + RTL, subscriptions via RevenueCat (subscriptions + webhook).

4. **Could-haves**: drug name autocomplete (RxNorm), interactions (licence + legal review), updates feed and info content (your own content), Health Records import (Apple entitlement), SMS to a Medfriend, web caregiver dashboard.

5. **Fixes from replica-entrepreneur**: after running it on the original's reviews.

## Schema test (2026-12-17)

Loaded on Postgres 16 with an `auth` stub that stands in for Supabase. Results:
- Taking a dose dropped the stock from 30 to 29 ✔
- A second dose in the same slot → rejected by `one_dose_per_slot` ✔
- The owner sees the meds; adherence = 1 taken, 1 missed, 50.0% ✔
- An alerts-only medfriend: 0 meds, sees the profile name only, cannot promote themselves to manager ✔
- A stranger: 0 meds, adding a med rejected by RLS ✔
- Found and fixed: infinite recursion between the `profiles` and `profile_members` policies.

Not tested: Supabase itself (Auth, Realtime, pg_cron), the jobs, and the client app.

Next step: `/replica-design`
