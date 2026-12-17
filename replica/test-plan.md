# Test plan

App: مواظبة (`replica/app`). Flows from `recon.md`. Automated cases are in `app/e2e/` (Playwright, web build, local data, Asia/Riyadh, 390×844) and run with `npm run e2e`. Every e2e case fails on a console error, a page error or a 5xx, and screens marked **axe** are scanned for WCAG 2 A/AA.

Status: ✅ automated and passing · 🧪 unit/SQL test · ✋ manual (needs a device or a real account) · ⏳ not built.

## F01 Add / edit / delete a medication

| id | case | status |
| --- | --- | --- |
| F01-H1 | add daily med → shows on Today and أدويتي (axe) | ✅ |
| F01-H2 | edit → change to every 3 days → label updates; delete needs two taps (axe) | ✅ |
| F01-E1 | empty name, time 25:99 → errors, nothing saved (axe) | ✅ |
| F01-E2 | specific weekdays: none chosen → error; Friday → saved | ✅ |
| F01-E3 | as needed: no times; log from its page; stock −1 after reload | ✅ |
| F01-E4 | 150-character name with emoji and accents stays inside the screen | ✅ |
| F01-E5 | Arabic digits in every number field (٢٫٥, ٣٠) | 🧪 medFormRules.test |
| F01-E6 | every N days outside 2..90, or not whole → error | 🧪 |
| F01-E7 | edit a schedule → stale future pending rows dropped, logged doses kept | 🧪 SQL |
| F01-N1 | link to a deleted medication → "not found" | ✅ |
| F01-N2 | stranger cannot insert into someone else's profile | 🧪 SQL |

## F02 Take a dose / F03 skip or reschedule

| id | case | status |
| --- | --- | --- |
| F02-H1 | take a due dose → chip أُخذت, stock −1; undo → stock back (axe) | ✅ |
| F02-E1 | double tap أُخذت → logged once (stock −1, not −2) | ✅ |
| F02-E2 | reload → logged dose still there | ✅ |
| F02-E3 | two devices log the same slot → one row (`one_dose_per_slot`) | 🧪 SQL |
| F02-E4 | DST gap / overlap, travel across zones, fixed-zone toggle | 🧪 schedule.test |
| F02-E5 | reminder notification with Take / Snooze actions | ✋ device |
| F03-H1 | skip; reschedule +30 → chip مؤجّلة | ✅ |
| F03-E1 | unlogged after 60 min → missed (client and `detect_missed`) | 🧪 |

## F04 Refill

| id | case | status |
| --- | --- | --- |
| F04-H1 | stock ≤ threshold → warning; refill 30 → stock 33, warning gone (axe) | ✅ |
| F04-E1 | refill 0 → error | ✅ |
| F04-E2 | refill alert once per refill cycle, respects quiet hours | 🧪 SQL + shared.test |

## F05 Report

| id | case | status |
| --- | --- | --- |
| F05-H1 | 1 taken + 1 skipped = ٥٠٪; filter one med = ١٠٠٪; switch to 30 days (axe) | ✅ |
| F05-E1 | no data → empty message | ✅ |
| F05-E2 | PDF export / share to doctor | ⏳ |

## F06 Caregiver

| id | case | status |
| --- | --- | --- |
| F06-N1 | local mode explains an account is needed (axe) | ✅ |
| F06-H1 | owner invites; caregiver accepts; missed dose → one alert to the caregiver | 🧪 SQL |
| F06-N2 | only the owner invites / lists caregivers; bad or used token rejected | 🧪 SQL |
| F06-E1 | alert message contains no drug name | 🧪 shared.test |
| F06-H2 | the same with two real accounts and email codes | ✋ needs Supabase project |

## F07 Measurements, F08 Dependents

⏳ not built (should-have). Database tables exist; screens are marked «قريبًا».

## F09 Travel

| id | case | status |
| --- | --- | --- |
| F09-H1 | local schedule follows the device zone; fixed schedule keeps home time | 🧪 schedule.test |
| F09-E1 | profile time zone updated on launch (server plans in the right zone) | ✋ |

## Account

| id | case | status |
| --- | --- | --- |
| A-H1 | tabs are اليوم / أدويتي / التقارير / حسابي (axe) | ✅ |
| A-H2 | delete account → data gone after reload | ✅ |
| A-H3 | delete account on the server removes every row | 🧪 SQL |
| A-E1 | email code wrong / expired → message | ✅ (earlier flow3, dummy server) |

## Legal and privacy

| id | case | status |
| --- | --- | --- |
| L-N1 | sign-up blocked until the consent box is ticked (axe) | ✅ |
| L-H1 | privacy and terms open from sign-in without an account; reviewer note not shown (axe) | ✅ |
| L-H2 | terms state "not medical advice" and the emergency number ٩٩٧ | ✅ |
| L-H3 | «تنزيل نسخة من بياناتي» downloads JSON with my medications | ✅ |
| L-E1 | retention: alerts > 90 days, audit > 365 days purged | 🧪 SQL |
| L-E2 | consent version stored with the account (Supabase metadata) | ✋ needs Supabase project |

## Last run (2026-12-17, after the redesign)

- e2e 23/23 (Playwright, axe on each flow); the time picker replaces typed times (helpers `setTime`, `riyadh` rounds to 5 minutes).
- unit 58/58 (vitest), including `dayParts` and the 12-hour clock.
- tsc clean; brand sweep clean; 28 contrast pairs, 0 failing AA.

## Earlier run (2026-12-17)

- e2e: 23 passed, 0 failed (`npm run e2e`)
- unit: 39 passed (`npm test`)
- SQL: all backend checks passed + seed (`bash supabase/tests/run.sh`)
- type check: clean; Deno check of both edge functions: clean
