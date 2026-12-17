# Components: medication app (Arabic-first, RTL)

Tokens: `tokens.json` → `tokens.css` / `tailwind.tokens.js` (run `build_tokens.py`). Components use roles (`bg-accent text-on-accent`), never raw hex.
Icons: **Lucide** (ISC licence). No icon, illustration or photo from the original. All copy below is written fresh in Arabic.
Preview: `preview.html` (open in a browser; `preview.png` is its screenshot).

## Rules for the whole system

- **RTL first.** Use logical properties only (`margin-inline-start`, `padding-inline-end`, `start/end` in Tailwind: `ms-4`, `pe-3`). Never `left/right`. In React Native: `I18nManager.forceRTL(true)` for Arabic, `start/end` in styles.
- **Icons that mirror in RTL:** back/forward arrows, chevrons, "send". **Icons that do not mirror:** clock, check, plus, search, the pill, media play.
- **Numbers:** the user picks Arabic-Indic (١٢:٣٠) or Western (12:30) digits in settings; the default follows the device locale. Times are always shown with ص/م in Arabic.
- **Accent vs danger:** maroon (accent) and red (danger) are both warm. Never use colour alone to mean "missed": a missed dose always has the ✕ icon **and** the word «فائتة». Taken = ✓ + «أُخذت».
- **Touch targets** ≥ 44×44 px. **Focus:** 2px ring in `focus`, 2px offset, visible on keyboard and switch-control focus.
- **Motion:** `motion-base` for sheets and modals, none when the OS asks for reduced motion.

---

```
Button
  variants  primary (bg accent, text on-accent), secondary (bg accent-soft, text accent),
            ghost (transparent, text accent), danger (bg danger, text on-accent)
  sizes     sm 36px, md 44px, lg 52px (full width on mobile forms)
  states    default, pressed (accent-hover), focus-visible (ring), disabled (40% opacity, no press),
            loading (spinner replaces icon, label stays for screen readers)
  tokens    radius md, type base/600, padding-inline 16
  a11y      real button role; loading sets aria-busy; disabled sets aria-disabled
  copy      «حفظ»، «إضافة دواء»، «إرسال التقرير»، «دعوة مرافق»
  used on   S06, S07, S08, S09, S12, S14, S16

Dose action button (round)
  variants  take (bg accent, check icon), skip (bg surface, x icon), reschedule (bg surface, clock icon)
  size      56px circle + label under it (type sm)
  states    default, pressed, focus-visible, disabled (dose already logged), loading
  order     in RTL, reading right → left: تخطٍّ، أُخذت، تأجيل; the primary action stays in the middle
  a11y      label includes the drug: «أخذتُ جرعة سيمفاستاتين ٥ ملغ الساعة ١٢:٠٠»
  used on   S02

Dose card (modal sheet)
  parts     drag handle, top row (info, edit, delete icons at the end side), pill icon 48px,
            name (type lg), «موعدها ٨:٢٠ ص اليوم», «حبة واحدة», row of 3 dose action buttons
  states    pending, taken («أُخذت ٨:٢٤ ص» + success-soft), skipped, missed (danger-soft + ✕ + «فائتة»),
            offline (a small «سيُزامَن لاحقًا» note)
  tokens    bg surface-raised, radius lg (top corners), shadow pop, overlay at 40%
  a11y      focus moves into the sheet on open and back to the dose on close; swipe down or Esc closes
  used on   S02

Timeline row (Home)
  parts     time (start side), pill icon, name + strength, dose qty, status chip (end side)
  states    upcoming, due now (accent-soft background), taken, skipped, missed, as-needed
  empty     illustration slot (our own art), «لا أدوية اليوم», button «إضافة دواء»
  loading   3 skeleton rows
  used on   S01

Status chip
  variants  taken (success-soft / success, ✓), missed (danger-soft / danger, ✕), skipped (surface / text-muted, ⤼),
            pending (accent-soft / accent, clock), low stock (warning-soft / warning, !)
  tokens    radius pill, type xs, padding 4 × 10
  used on   S01, S05, S06, S12

Pill icon
  shapes    round, oval, capsule, inhaler, liquid, injection, drops, patch (our own drawings)
  colour    from pill-palette (user choice)
  badge     small ✓ / ✕ at the top-end corner
  sizes     24, 32, 48
  a11y      decorative (aria-hidden); the name next to it carries the meaning
  used on   S01, S02, S05, S06, S12

Header bar
  variants  accent (bg accent, text on-accent: main tabs), tinted (bg = the medication's pill colour at 25%, on S06),
            plain (bg bg, border bottom)
  parts     back (start side, mirrored chevron), title (centre), up to 2 actions (end side)
  height    56 + safe area
  used on   S04, S05, S06, S12, S15

Tab bar
  tabs      «الرئيسية» (house), «التحديثات» (newspaper), «أدويتي» (pill), «المزيد» (menu)
  states    active (accent, label 600), inactive (text-muted)
  order     first tab at the right edge (RTL)
  a11y      tablist / tab roles, «٤ من ٤» position read out
  used on   all main screens

Segmented control
  use       report period («هذا الأسبوع / الشهر / مخصص»), medication filter
  states    selected (bg bg, shadow card, text accent), unselected (text-muted), focus-visible
  used on   S12

Adherence ring
  value     0-100% in accent; track in border
  centre    «٩٢٪», under it «التزام هذا الأسبوع»
  a11y      role progressbar, aria-valuenow
  used on   S12

Day timeline (report)
  parts     day heading «الأربعاء، ٢٥ ديسمبر» (+ Hijri date in text-muted), groups «فائتة (٠)» / «أُخذت (٤)»
  empty     a group with zero is shown in text-muted, collapsed
  used on   S12

Line chart (measurements)
  parts     y axis (on the start side in RTL), x axis dates reading right → left, points + line in accent,
            normal range band in success-soft (optional), tap a point for a tooltip
  states    empty («لا قراءات بعد»), one point (dot only), filled
  a11y      a hidden table with the same readings for screen readers
  used on   S15

Adherence dots row
  states    taken (✓ in success), missed (✕ in danger), no dose (empty circle in border)
  used on   S15

List row
  variants  detail (label in text-muted + value), navigation (chevron, mirrored), reading (value + unit, date)
  height    min 56
  used on   S05, S06, S15, S17

Text input
  states    default (border-input), focus (focus ring), error (danger border + message under it), disabled
  parts     label above (never placeholder-only), hint, error «أدخل اسم الدواء»
  numbers   numeric keypad for doses and readings; accepts both digit sets
  used on   S07, S08, S09, S16

Time picker
  use       dose times; 12h with ص/م in Arabic
  extras    quick picks «بعد الفجر»، «بعد الإفطار»، «قبل النوم» (prayer and Ramadan anchors: product idea, not yet validated)
  used on   S03, S07, S09

Stepper (multi-step form)
  use       add a medication: الاسم ← الجرعة والشكل ← المواعيد ← التعليمات ← الشكل واللون
  parts     progress bar (fills right → left), back, «التالي»
  used on   S07

Content card
  parts     media slot (our own content), title, one line, CTA, dismiss ✕ (end side)
  used on   S04, S10

Toast
  variants  success, error, info, offline
  copy      «تم تسجيل الجرعة» with «تراجع» for 5 seconds
  a11y      aria-live polite (error: assertive)
  used on   all

Empty state
  parts     our own illustration, title, one line, primary button
  used on   S01, S05, S12, S15
```
