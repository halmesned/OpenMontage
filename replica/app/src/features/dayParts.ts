import { partsInZone } from '../domain/time';

export type DayPart = 'morning' | 'noon' | 'evening' | 'night';
/** الصباح 4-12, الظهر 12-15, المساء 15-21, الليل 21-4 (local wall clock). */
export function dayPart(ms: number, tz: string): DayPart {
  const h = partsInZone(ms, tz).h;
  if (h >= 4 && h < 12) return 'morning';
  if (h >= 12 && h < 15) return 'noon';
  if (h >= 15 && h < 21) return 'evening';
  return 'night';
}
export const DAY_PARTS: DayPart[] = ['morning', 'noon', 'evening', 'night'];

/** «بعد ٢ س و١٥ د», «بعد ٤٠ د», «الآن». */
export function untilLabel(ms: number, now: number, num: (n: number) => string): string {
  const min = Math.round((ms - now) / 60_000);
  if (min <= 0) return 'الآن';
  const h = Math.floor(min / 60), m = min % 60;
  if (!h) return `بعد ${num(m)} د`;
  return m ? `بعد ${num(h)} س و${num(m)} د` : `بعد ${num(h)} س`;
}
