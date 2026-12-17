# Architecture: (name to come, from /replica-brand), a rebuild of Medisafe's core features

For: a commercial product to sell. **First market: Saudi Arabia and the Gulf.** Mobile-first (iOS + Android), Arabic-first. Reminders run on the device.
Sources: `replica/recon.md`, `replica/features.csv`. Schema: `replica/schema.sql` (tested on Postgres 16, see the bottom).

## Stack

| layer | choice | why |
| --- | --- | --- |
| mobile | **Expo (React Native) + TypeScript** | one codebase for iOS and Android; `expo-notifications` for local notifications with action buttons |
| local storage | **expo-sqlite** (+ a sync layer, Drizzle on the device) | the dose log has to work offline; a reminder that waits for the network is a failed reminder |
| web | **Next.js** (landing page + web caregiver dashboard later) | needed for /replica-launch; not in the vertical slice |
| styling | NativeWind (Tailwind) from replica-design's tokens | one source of tokens for mobile and web |
| database | **Postgres + self-hosted Supabase on a cloud with a data centre in Saudi Arabia** | Supabase cloud has no Gulf region (see below). The schema and code stay the same; only where it is hosted changes |
| auth | **Supabase Auth**: Sign in with Apple + Google + email OTP | Apple requires Sign in with Apple if you offer another social sign-in (App Store guideline 4.8) |
| payments | **App Store / Google Play subscriptions via RevenueCat** (not Stripe) | Apple requires in-app purchase for selling digital features inside the app (guideline 3.1.1). Stripe is only for the web later. |
| push | APNs / FCM directly (not through Expo Push) | one fewer intermediary outside the Kingdom; the payload carries no health data (see below) |
| SMS | a local Saudi SMS provider with a registered sender ID (could, later) | SMS alert to a Medfriend with no app; a cost per message, so a premium feature |
| email | Resend | invites, PDF reports, refill reminders |
| jobs | **pg_cron + Supabase Edge Functions** | missed-dose detection and the alert queue live next to the data; no separate server |
| PDF | rendered on the device (`expo-print`) | the health data does not leave the device to a third-party PDF service |
| files | Supabase Storage (avatars only) | |
| monitoring | Sentry self-hosted in the same region, or a hosted one with no health data at all | |

One database, no microservices.

## The Saudi and Gulf market: what changes (searched 2026-12-17)

**What I found (from the sources below; verify against the official texts with a lawyer):**

1. **Saudi Arabia, PDPL**: health data is sensitive data. Transfer outside the Kingdom is allowed only on conditions (a permitted purpose, a level of protection no lower than the PDPL's, the minimum data necessary), and it needs a documented risk assessment before any continuous or wide transfer of sensitive data. SDAIA issued the Transfer Regulation (v2.0, August 2024), standard contractual clauses (September 2024) and a transfer risk-assessment guide (February 2025). These come from law-firm summaries; the official text is with SDAIA.
2. **SFDA (medical devices)**: guide MDS-G-027 (August 2025) lists as an example of an app that is **not** a medical device: an app that reminds you to take medication without managing the dose or giving drug-specific recommendations. So the v1 core loop is likely outside the device regime. **Drug interactions, dose changes or dose recommendations could change the classification** and would need an SFDA determination and possibly a marketing authorisation (MDMA). The measurements and charts are not mentioned in what I read: ask the SFDA if in doubt.
3. **UAE, Federal Law No. 2 of 2019** (ICT in the health fields): Article 13 forbids storing, processing or transferring health data outside the UAE except as approved, with exceptions in later decisions (Cabinet Decision 32/2020, Ministerial Decision 51/2021). Whether it applies to a consumer app with no health provider behind it is a question for a UAE lawyer. Practically: **you may need hosting inside the UAE too**, or delay the UAE.
4. **Supabase**: no Saudi or UAE region in its official list as far as the results show; the closest is Mumbai. Region choice by itself is not a compliance guarantee, per Supabase itself.

**Decisions that follow:**
- **Host in the Kingdom** first: self-hosted Supabase (or plain Postgres + PostgREST + GoTrue) on a cloud with a data centre in Saudi Arabia. Which providers have a region inside the Kingdom now and with which certifications (e.g. CST cloud classification): **verify before choosing**.
- **UAE as a second phase** with its own hosting, or after a legal opinion; Kuwait, Qatar, Bahrain and Oman: I did not research their laws; each needs checking.
- **Nothing health-related in what leaves the Kingdom**: a Medfriend push says "Sara has a missed dose, open the app" with no drug name; the details are fetched from the server inside the Kingdom. Local reminders stay on the device. RevenueCat, Sentry and email get no health data.
- **v1 stays a reminder and a log** with no dose or interaction recommendations, to stay inside the SFDA exclusion. Interactions stay "could", after a legal and regulatory determination.
- **Arabic first**: RTL from day one, Arabic copy written natively (not translated), Arabic or Western numerals per the user's choice, a Hijri calendar alongside the Gregorian one in the report.
- **Market ideas (not yet validated)**: a **Ramadan mode** that moves doses between iftar and suhoor; times **anchored to prayer times** (after Fajr, after Isha). These are features Medisafe does not show in the recon sources and may be a positioning angle: test them with /replica-entrepreneur.
- **Payment**: in-app purchase via the App Store / Google Play (the local price tier in SAR), no external payment link.

**Still needs verification:**
- Whether a consumer app needs a separate licence from the Ministry of Health or NPHIES-related rules (not researched).
- Whether SDAIA registration is required (one 2026 source mentions a proposed amendment to make it mandatory for those who transfer data abroad; its status is not confirmed).
- The current list of cloud regions inside the Kingdom and the UAE.

Sources:
- [SDAIA: PDPL Implementing Regulation](https://sdaia.gov.sa/en/SDAIA/about/Documents/ImplementingRegulation.pdf)
- [Dentons: Saudi Arabia's framework for cross-border data transfers (May 2025)](https://www.dentons.com/en/insights/alerts/2025/may/15/saudi-arabias-framework-for-cross-border-data-transfers)
- [PwC: KSA PDPL series, part 3 (2024)](https://www.pwc.com/m1/en/media-centre/2024/documents/PDPL-Part-3-EN.pdf)
- [HFW: Cross-border data transfers in KSA](https://www.hfw.com/insights/cross-border-data-transfers-in-ksa-standard-contractual-clauses-vs-binding-common-rules/)
- [SFDA: MDS-G-027 (August 2025)](https://www.sfda.gov.sa/sites/default/files/2025-08/MDS-G027.pdf)
- [UAE Ministry of Justice: Federal Law No. 2 of 2019](https://elaws.moj.gov.ae/UAE-MOJ_LC-En/00_Health/UAE-LC-En_2019-02-06_00002_Kait.html?val=EL1)
- [Al Tamimi: exemptions to the UAE health data transfer restrictions](https://tamimi.com/law-update-articles/setting-healthy-boundaries-regulated-exemptions-to-restrictions-on-the-transfer-the-health-data-outside-of-the-uae)
- [Taylor Wessing: health data in the UAE (August 2021)](https://www.taylorwessing.com/en/insights-and-events/insights/2021/08/me-health-data-in-the-uae-how-the-health-data-law-works-what-it-protects-and-what-exemptions-exist)
- [Supabase: available regions](https://supabase.com/docs/guides/platform/regions)
- [Supabase: data residency and transfers FAQ](https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq)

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
- **Data residency:** every service holding health data runs inside the Kingdom; anything outside (APNs/FCM, RevenueCat, the app stores) gets no drug names or readings.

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
