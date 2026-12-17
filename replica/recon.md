# Recon map: Medisafe Medication Management (iOS)

Scope: the core loop. Adding a med and its schedule, a reminder when a dose is due, logging the dose (take / skip / reschedule), refills, the adherence report, Medfriend (caregiver alerts), family profiles and measurements.
For: **to be confirmed by the user** (own use, a niche such as care homes or caregivers, or a product to sell).
Date: 2026-12-17

## How reliable this is

- **Confirmed:** what appears in the App Store listing text and in the 7 official screenshots (fetched 2026-12-17).
- **Inferred:** any screen or field marked `inferred` or `guess`. These are reasoned from a button or a sentence in the listing, not seen.
- **Old screenshots:** the screenshots carry dates from 2019 (Sep 2019, Apr 2019). The current app (v9.53.1, 2026-12-02) may look different. The release notes mention an "Updates" section and a "Manage" section that are not fully visible in the screenshots.
- **Help center not read:** medisafeapp.com returned HTTP 403 from Cloudflare. Per the skill's rules, I made no attempt to get around it. The help center is the most complete source: open it yourself in a browser and paste in what is useful, or run the app on your own account.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | App Store listing (lookup API) | https://itunes.apple.com/lookup?id=573916946 | v9.53.1, updated 2026-12-02, rating 4.71 from 101,715 ratings, free, iOS 17+, 16 languages including Arabic, 17+ age rating |
| 2 | App Store page | https://apps.apple.com/us/app/medisafe-medication-management/id573916946 | description, release notes |
| 3 | App Store screenshots (7) | is1-ssl.mzstatic.com (links in the lookup response) | saved in `replica/screens/appstore-1..7.png` for reference only |
| 4 | Help center / FAQ | https://www.medisafeapp.com/help/ | **not read**: Cloudflare 403 |
| 5 | Marketing site | https://www.medisafeapp.com/ | **not read**: Cloudflare 403 |
| 6 | Terms of use | https://www.medisafeapp.com/terms-and-conditions/ | **not read**. Read them before using your own account for recon, to check for a no-competing-product clause |
| 7 | Privacy policy | https://medisafeapp.com/privacy-policy/ | not read |

## Core loop

When a dose is due, a reminder fires. The user taps Take, Skip or Reschedule. That log builds an adherence report the user can send to a doctor, and the user's Medfriend is alerted if a dose is missed.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Home (daily timeline) | "Home" tab | today's doses grouped by time | tab bar, dose list, profile avatar | not seen (inferred from the tab name) |
| S02 | Dose action card | tap a dose on Home, or the notification | log one dose | modal card, med icon, scheduled time, quantity, Skip/Take/Reschedule buttons, info/delete/edit icons | filled (screenshots 1, 5) |
| S03 | Reschedule dose | Reschedule on S02 | move one dose to another time | time picker | not seen (inferred) |
| S04 | Updates feed | "Updates" tab | content cards about your meds | header with avatar and name, +, dismissable cards, video, Learn More button | filled (screenshot 4) |
| S05 | Medications list | "Medications" tab | all the profile's meds | list, add button | not seen (inferred) |
| S06 | Medication detail | tap a med on S05 | one med's details | colored header with the pill shape, name and strength, last taken, next reminder, Reminders, Instructions, Info (article and video), Refill, Add Dose, Edit | filled (screenshot 3) |
| S07 | Add / edit medication | + or Edit | define the med and its schedule | multi-step form: name, strength, form, shape and color, schedule, quantity, instructions | not seen (inferred) |
| S08 | Refill | Refill on S06 | update stock and set a refill reminder | quantity input, refill threshold | not seen (inferred from the button and the listing) |
| S09 | Add an unscheduled dose | Add Dose on S06 | log an as-needed dose | time, quantity | not seen (inferred) |
| S10 | Med info (article / video) | Info on S06 or a card on S04 | educational content | article, video player | partly seen (thumbnails in screenshots 3 and 4) |
| S11 | Drug interactions | listing (US only) | warn about drug-to-drug interactions | warning list by severity | not seen (screenshot 3 only carries the title) |
| S12 | Adherence report | the "More" or "Manage" menu (guess) | adherence over a period | period filter (Last Week), med filter (All Meds), adherence % ring, by day: MISSED (n) / TAKEN (n), Send button | filled (screenshot 2) |
| S13 | Send the report as PDF | Send on S12 | send the report to a doctor | share sheet, PDF | not seen (listing: "visual informative PDF") |
| S14 | Invite a Medfriend | More / Manage | invite a person to be alerted about missed doses | image, explanation, Invite Medfriend button | filled (screenshot 6) |
| S15 | Measurement detail | measurements list | track one reading (e.g. LDL) | line chart, adherence dots by day, readings list with value, unit, date and time, + | filled (screenshot 7) |
| S16 | Add a measurement | + on S15 | log a reading | value, unit, time | not seen (inferred) |
| S17 | More / Manage | "More" tab (renamed "Manage" in v9.53, guess) | gateway to the other features | menu | not seen |
| S18 | Family profiles (dependents) | the avatar at the top | switch between family members | profile list, add profile | not seen (listing: "Manage your entire family from one account") |
| S19 | Reminder settings and sounds | settings | reminder tones, snooze, travel time zone | toggles, sound list | not seen (listing: Medtones, time-zone support) |
| S20 | Sign up / sign in | first launch | account and sync | email, Apple sign-in (guess) | not seen |
| S21 | Import from Health Records | settings (US) | import meds and prescriptions from Apple Health Records | HealthKit permission | not seen (listing) |
| S22 | System notification | the lock screen | due-dose reminder | actionable notification (Take / Snooze, guess) | not seen |

## Flows

```
F01 Add a new med with a daily schedule
    S05 -> S07 (name -> strength/form -> schedule -> time -> quantity -> instructions -> shape/color) -> S06
    happy path clicks: about 8-10 (estimate; the real flow was not seen)
    edge: name not in the drug database, every N days, specific weekdays, as needed, tapering dose, dose with an end date

F02 Take a dose on time
    S22 notification -> S02 -> Take -> S01 (status updated)
    happy path clicks: 2 (tap the notification + Take). The number to beat: 1 from the notification directly
    edge: the device is asleep or offline, logged twice, logged late (record the actual time), time zone changed

F03 Skip or reschedule a dose
    S02 -> Skip (a reason? guess) | Reschedule -> S03 -> confirm
    happy path clicks: 2-3
    edge: rescheduled past the next dose, skip counts as missed in the report or not

F04 Refill
    S06 -> Refill -> S08 -> enter quantity -> save
    plus: an automatic reminder when stock falls below a threshold
    happy path clicks: 3-4
    edge: stock runs out, partial dose, more than one pharmacy

F05 Send the report to the doctor
    S17 -> S12 -> choose period and meds -> Send -> S13 (PDF) -> share sheet
    happy path clicks: 4
    edge: period with no data, a med deleted mid-period, report for a dependent

F06 Medfriend alerted about a missed dose
    S14 -> Invite -> share link -> the friend accepts -> dose missed -> alert to the friend
    happy path clicks: 3 (for the inviter)
    edge: the friend has no app, cancelling the invite, privacy settings (what the friend sees), delay before an alert

F07 Log a measurement
    S15 -> + -> S16 -> save -> chart updated (and sync to HealthKit)
    happy path clicks: 3
    edge: unit mg/dL vs mmol/L, out-of-range value, duplicate reading from HealthKit

F08 Manage a dependent
    S18 -> add profile -> S07 for their meds -> switch between profiles
    edge: whose phone gets the notification, sync between two devices in real time

F09 Travel to another time zone
    automatic: the reminders keep their times (the listing confirms time-zone support)
    edge: keep the time in the original zone (for medicines that are time-sensitive) or move to the new local time
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Tab bar | 4 tabs: Home, Updates, Medications, More | active, inactive | everywhere |
| Header bar | blue with title, colored from the med's color | with back, close, + or Send | S04, S06, S12, S15 |
| Dose card (modal) | scheduled, as needed | default, taken, skipped, missed | S02 |
| Round action button | Skip (grey), Take (primary blue), Reschedule (grey) | default, pressed | S02 |
| Pill icon | shape × color (round, capsule, inhaler, ...) | taken badge (green check) | S01, S02, S06, S12 |
| Adherence ring | percentage | 0-100% | S12 |
| Day timeline | MISSED / TAKEN groups with count | empty (0), filled | S12 |
| Segmented filter | period, meds | selected | S12 |
| Line chart | with points | empty, filled | S15 |
| Adherence dot row | taken (empty) / missed (red) | | S15 |
| Content card | video, article | dismissable (X) | S04, S06 |
| Reading list row | value, unit, date and time, chevron | | S15 |
| Detail row | label + value (Reminders, Instructions) | | S06 |
| Primary button (wide) | "Invite Medfriend" | default, disabled (guess) | S14 |
| Icon actions | info, delete, edit | | S02 |
| Avatar + name | profile switcher | | S04 |

## Inferred data model

```
User         id, email, name, avatar, locale, timezone, created_at
             evidence: S04 (avatar and name), listing (multi-language, time-zone support)
             confidence: high (fields: medium)

Profile      id, owner_user_id, name, avatar, relation (self | dependent), birth_date? 
             evidence: listing "Manage your entire family from one account", avatar on S04
             confidence: medium

Medication   id, profile_id, name, strength, unit (mg...), form (pill | inhaler | ...),
             shape, color, instructions (e.g. "with food"), rx_source (manual | health_records),
             stock_qty, refill_threshold, active, created_at
             evidence: S06 (name, strength, instructions, color, Refill), S02 (inhaler icon), listing (refill, Health Records)
             confidence: high for name/strength/instructions; medium for the rest

Schedule     id, medication_id, kind (daily | weekdays | every_n_days | as_needed | cyclic?),
             times[] , qty_per_time, start_date, end_date?, timezone_mode (fixed | local)
             evidence: S06 "Every Day, 12:00 (Take 1)", listing (time zone)
             confidence: medium (types other than daily are a guess)

DoseEvent    id, medication_id, scheduled_at, status (pending | taken | skipped | missed | rescheduled),
             actual_at?, rescheduled_to?, qty, skip_reason?, logged_by_user_id
             evidence: S02 (Skip/Take/Reschedule), S12 (MISSED/TAKEN with time), S06 (Last Taken)
             confidence: high

RefillEvent  id, medication_id, qty_added, at
             evidence: Refill button on S06
             confidence: guess

Measurement  id, profile_id, type (blood_glucose | blood_pressure | weight | pulse | temperature | ldl ...),
             value, value2? (diastolic), unit, measured_at, source (manual | healthkit)
             evidence: S15, listing (5 types synced with HealthKit)
             confidence: high

MedfriendLink id, patient_profile_id, friend_user_id?, invite_token, status (pending | active | revoked),
             alert_channels (push | sms? | email?), alert_delay_min?
             evidence: S14 ("alerted if you miss a dose"; can text, email or call)
             confidence: medium

Report       (computed, not stored): profile_id, period, med_ids → adherence %, events by day
             evidence: S12, listing (PDF)
             confidence: high

ContentCard  id, medication_ref, kind (video | article | interaction), dismissed_at
             evidence: S04
             confidence: medium

Interaction  (external data) drug_a, drug_b, severity, description
             evidence: listing (US only)
             confidence: guess for the source; it is a licensed database (see out of scope)
```

Relationships: User 1-n Profile, Profile 1-n Medication, Medication 1-n Schedule, Medication 1-n DoseEvent, Medication 1-n RefillEvent, Profile 1-n Measurement, Profile 1-n MedfriendLink, Medication n-n Interaction (via drug codes).

## Feature matrix

See `features.csv`. Must: 14, should: 12, could: 7, skip: 6.

## Out of scope (cannot or should not be cloned)

- **Character voice reminder tones** (Darth Vader, Dr. Evil, Austin Powers, Elsa): licensed characters and voices. Replace them with sounds of your own.
- **Educational content and videos about medicines** (the pharmacist videos and articles): content Medisafe owns or licenses. Replace it with a licensed source or your own content reviewed by a pharmacist.
- **The drug interaction database**: built on a commercial clinical database (which source Medisafe uses is unconfirmed). You need your own licence (e.g. FDB, Medi-Span, DrugBank) or a free source with a narrower scope (US NLM RxNorm/RxNav data; the RxNav interaction API was retired in 2024 per NLM, which needs verification).
- **Health Records import**: possible through HealthKit Clinical Records, but it needs a special Apple entitlement and is limited to US providers. Moved to "could".
- **The brand, its claims and its awards**: "#1 by pharmacists", the press mentions, the HIPAA recognition. They belong to Medisafe.
- **Partnerships with pharma companies and health systems** (inferred from Medisafe's business model; not confirmed in the sources I read).
- **Regulation**: not a feature, but a hard requirement. Health data falls under HIPAA in the US if you work with providers, GDPR (special category data) in Europe, and local data-protection laws elsewhere (e.g. Saudi Arabia's PDPL). And the interaction feature may raise medical-device questions (SaMD) depending on the country. A legal review is needed.

## Size

Screens 22, flows 9, entities 10 (2 of them computed or external). Hard parts:
1. **Reliable local notifications**: the iOS limit of 64 pending local notifications, complex schedules, time zones, actions from the notification without opening the app, offline.
2. **Real-time sync between family and Medfriend**, plus the missed-dose alert from the server (needs a job that detects an unlogged dose and sends a push, SMS or email).
3. **Drug data and interactions**: a licence, cost and medical responsibility.

Size: **L** (a quarter) for the core loop + family + Medfriend + measurements + PDF report. Without interactions, Health Records and HealthKit: **M**.

Next step: `/replica-architect`
