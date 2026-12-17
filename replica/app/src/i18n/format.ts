// Arabic formatting. Arabic-Indic digits by default; Gregorian calendar with the Hijri date alongside.
const nf = new Intl.NumberFormat('ar-SA-u-nu-arab');
export const num = (n: number) => nf.format(n);

export function timeOf(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('ar-SA-u-nu-arab', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz }).format(ms);
}
export function dayTitle(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-arab', { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz }).format(ms);
}
export function hijri(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', { day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }).format(ms);
}
/** Accepts Arabic-Indic or Western digits. */
export function toWesternDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}
export function parseWallTime(input: string): string | null {
  const m = toWesternDigits(input.trim()).match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}
export function wallTimeLabel(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const d = Date.UTC(2000, 0, 1, h, m);
  return new Intl.DateTimeFormat('ar-SA-u-nu-arab', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(d);
}
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Riyadh';
}
