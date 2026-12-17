# Bugs

Severity: S1 data loss / security / core flow blocked · S2 feature broken, no workaround · S3 broken with a workaround or visibly wrong · S4 cosmetic.
All found and fixed on 2026-12-17 in this pass; each has a test that failed before the fix (B01–B04 in `app/e2e`, B05 in `supabase/tests`).

## B01 · S3 · option chips and colour swatches had no checked state for screen readers
- Steps: open «دواء جديد», run axe (or VoiceOver / TalkBack) on the schedule chips.
- Expected: each radio reports selected / not selected.
- Actual: `aria-required-attr` on 15 elements; a screen reader user cannot tell which option is on.
- Fix: `aria-checked` on Chip, colour swatches and the fixed-zone switch. Test: F01-E1 axe scan.

## B02 · S3 · unnamed adherence ring, dose-card backdrop with a label but no role
- Steps: open التقارير, and the dose card; run axe.
- Actual: `aria-progressbar-name`, `aria-prohibited-attr`.
- Fix: label on the ring, `button` role on the backdrop. Tests: F05-H1, F02-H1 axe scans.

## B03 · S3 · deleting a medication stacked a second copy of the tabs
- Steps: أدويتي → a medication → حذف الدواء → نعم، احذفه.
- Expected: back on أدويتي, one navigation stack.
- Actual: a new tabs screen was pushed over the old one (two «لم تضف أدوية بعد» in the page); Back went to a stale copy.
- Fix: `router.dismissTo` instead of `router.replace` (also used after adding a medication and after an invite). Test: F01-H2 counts tab bars.

## B04 · S3 · refill confirmation showed the wrong total
- Steps: medication with stock 3 → إعادة تعبئة → 30 → إضافة للمخزون.
- Expected: «المخزون الآن ٣٣». Actual: «المخزون الآن ٦٣» (stored stock was right: 33).
- Cause: the message added the refill to data that had already been re-read after the save.
- Fix: compute the total before the write. Test: F04-H1.

## B05 · S2 · editing a schedule would have raised false missed-dose alerts (server)
- Steps (server): `materialise_doses()` creates pending rows for the next 48 h → user changes the dose time.
- Expected: the old slots disappear. Actual (before the fix): the old pending rows stayed, `detect_missed()` marked them missed and queued caregiver alerts for doses that were never due. Same when pausing a medication.
- Fix: trigger `drop_stale_pending` (migration `20261217000005_edit_meds.sql`). Tests: "schedule edit drops stale future pending doses", "pausing a medication drops its future pending doses".
- Note: found by reading the code while adding edit, before edit was released; no user was affected.

## To check (not reproduced)

- Native reminders (iOS 64-pending limit, Android channel, action buttons) were not run on a device.
- Supabase paths (email code, Realtime, RLS through PostgREST) were tested in SQL and with a dummy server, not against a real project.
- Hidden tab screens stay in the web DOM; screen readers skip them (`display: none`), but check on a real browser with VoiceOver.

## Second pass (2026-12-17, with the privacy and terms work)

### B06 · S3 · long text pages could not be scrolled by keyboard
- Steps: open سياسة الخصوصية on the web with the keyboard only; run axe.
- Actual: `scrollable-region-focusable`. The page has no focusable element, so Tab cannot reach the scroll area.
- Fix: `focusable` on the Screen scroll view. Test: L-H1 axe scans.

### B07 · S2 · the web app rendered left to right
- Steps: open the app on the web; look at the tab bar and the rows.
- Expected: Arabic, right to left (اليوم on the right). Actual: `<html lang="en">` with no `dir`. The tabs and rows ran left to right. `+html.tsx` only applies to static output, and the dev server and SPA builds serve Expo's own page.
- Fix: set `lang="ar"` and `dir="rtl"` at startup on the web (`_layout.tsx`). Test: the tabs case checks `dir`, `lang`, and that اليوم is right of حسابي. It fails without the fix.
- Native builds were not affected (`I18nManager.forceRTL`).

### B08 · S4 · back arrow pointed left on the web
- Fix: our own back button with a right arrow on the web. Test: F01-H2 checks it is on the right.

### B09 · S4 · «آخر ٧ يومًا»
- Fix: `days(n)` gives «٣–١٠ أيام» and «١١+ يومًا». Unit test added.

## Third pass (2026-12-17, visual redesign)

### B10 · S4 · React warning on every screen with the logo or the empty-state drawing
- Steps: open «تسجيل الدخول» on the web; read the console.
- Actual: `React does not recognize the accessibilityElementsHidden / importantForAccessibility prop on a DOM element` (react-native-svg passes them to `<svg>`).
- Fix: the drawing is hidden from screen readers by a wrapping `View aria-hidden`, not by props on `Svg` (`Brand.tsx`, `Organizer.tsx`). Test: every e2e test fails on a console error (`guard`).

### B11 · S4 · progress ring filled from the wrong place
- Actual: a mirrored transform started the arc at the bottom. Fix: plain `rotate(-90)`: starts at the top, runs clockwise. Checked in screenshots.

### B12 · S3 · daily bars in the report had labels but no role
- Actual: axe `aria-prohibited-attr` on 24 bars (30-day view). Fix: each bar is `role="img"` with «الخميس ١٧: ٨٠٪». Test: F05-H1 axe scan.
