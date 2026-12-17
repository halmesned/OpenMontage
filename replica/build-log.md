# Build log

App: `replica/app` (Expo SDK 58, Expo Router, TypeScript). Data layer: local fake (`src/data/fakeData.ts`) with the same signatures as the coming Supabase layer (`src/data/DataLayer.ts`).
Checks on every change: `npm run typecheck`, `npm test` (vitest, 17 tests), browser flow at 390 and 1440 px (Playwright, Asia/Riyadh, ar-SA): 0 console errors.
Screenshots for replica-diff: `replica/clone-screens/`.

| ID | date | state | missing | harder than expected |
| --- | --- | --- | --- | --- |
| shell | 2026-12-17 | done | | `npx expo install` needs api.expo.dev (blocked here); used offline mode with the SDK's bundled version list. Metro in CI mode does not watch files: restart after edits. |
| S20 sign in | 2026-12-17 | partial | real auth (Apple / Google / OTP) with replica-backend | |
| S01 home | 2026-12-17 | done | | time zones: wall-clock + IANA zone, DST gap/overlap rules written and tested |
| S02 dose card | 2026-12-17 | done | | |
| S03 reschedule | 2026-12-17 | partial | custom time picker; only +10/30/60 min | |
| S05 meds list | 2026-12-17 | done | | |
| S06 med detail | 2026-12-17 | partial | next reminder, refill, extra dose, edit, delete (buttons go to a "coming soon" screen) | |
| S07 add med | 2026-12-17 | partial | stepper, form, shape, weekdays / every N days / as-needed UI, time picker (typed HH:MM, both digit sets) | |
| S12 report | 2026-12-17 | partial | period and medication filters, PDF | |
| S17 more | 2026-12-17 | partial | entries for S14, S15, S18, S19 are stubs | |
| S22 notification | 2026-12-17 | partial | **written, not tested on a phone**: needs a development build (`npx expo run:ios`) or EAS | the 64-notification iOS limit: rolling plan of the next 60 |
| S04 updates | 2026-12-17 | stub | could-have | |

Known issues:
- Web only: the stack header's back arrow is not mirrored in RTL (native mirrors it with `forceRTL`).
- Native RTL (`I18nManager.forceRTL`) applies after the first app reload.
- Taking a dose from the notification writes locally; there is no server to sync to yet.

## Backend (2026-12-17)

| part | state | notes |
| --- | --- | --- |
| migrations + RLS | done | 4 migrations; 41 SQL checks + seed pass on Postgres 16 with an auth stand-in (`supabase/tests/run.sh`) |
| jobs | done | materialise, detect_missed, refill_low, expire_invites: idempotent; scheduled by pg_cron where available |
| send-alerts, revenuecat-webhook | done (not deployed) | logic unit-tested; Deno type-check passes |
| app on Supabase | partial | data layer + email-code sign-in + account deletion; not run against a real server (no Docker, no account here) |
| push token registration, Apple/Google sign-in, paywall | not done | need your EAS project, Apple / Google / RevenueCat setup |

## Differentiation, features and tests (2026-12-17)

- Name مواظبة / Mowazaba; tabs اليوم / أدويتي / التقارير / حسابي (Updates removed); light header; dose card with one wide «أُخذت» and «تأجيل» / «تخطٍّ» under it. See `legal-differentiation.md`.
- S07/S08 one form: daily, specific weekdays, every N days, as needed; fixed time zone; refill threshold. S06: next dose, log a dose now, refill, edit, delete. S12 is a tab with 7/30-day and per-medication filters. S14 caregivers (needs the Supabase build).
- Tests: e2e 18/18 (axe on 8 screens), unit 38/38, SQL all passed, tsc and Deno clean. Bugs B01–B05 in `bugs.md`, all fixed with a test.
- Screens still «قريبًا»: measurements (S15/S16), family profiles (S18), settings (S19), PDF report (S13).

## 2026-12-17 · Visual redesign (identity v2)
- Warm palette: maroon `#7b1e34` with saffron `#d99a2b` and ivory backgrounds; shadows instead of borders; radii 10/14/22/28.
- Our own drawings (react-native-svg): logo mark (capsule + tick), six medicine forms (pill, capsule, liquid, drops, injection, inhaler), 7-day organiser for empty states, progress ring.
- Today: greeting with Gregorian and Hijri date, dark hero card with ring and next dose, doses grouped by part of day (الصباح / الظهر / المساء / الليل), «حان موعدها» highlight, floating add button.
- Add medicine: form and colour picker with live preview; tap time picker (hour, 5-minute steps, ص/م) instead of typing.
- Report: real ring and day-by-day bars. Account: initials avatar and icon rows. App icon, Android adaptive icons and favicon redrawn from the mark.
- Splash: `expo-splash-screen` (logo on ivory #FBF8F4, held until the Arabic font loads, then fades). Checked with a throwaway `expo prebuild`: Android and iOS splash resources generated.
- `expo-system-ui`: the light-only setting now also applies on Android; root background ivory #FBF8F4.
- Final logo by a human brand designer is recommended.
