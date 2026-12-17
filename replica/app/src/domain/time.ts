// Time-zone maths with Intl only (no library). All instants are epoch ms (UTC).
import type { ISODate, WallTime } from './types';

const dtfCache = new Map<string, Intl.DateTimeFormat>();
function dtf(tz: string): Intl.DateTimeFormat {
  let f = dtfCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    dtfCache.set(tz, f);
  }
  return f;
}

/** Wall-clock parts of an instant in a zone. */
export function partsInZone(ms: number, tz: string) {
  const p: Record<string, number> = {};
  for (const part of dtf(tz).formatToParts(new Date(ms))) {
    if (part.type !== 'literal') p[part.type] = Number(part.value);
  }
  return { y: p.year, m: p.month, d: p.day, h: p.hour === 24 ? 0 : p.hour, mi: p.minute, s: p.second };
}

/** Offset of the zone from UTC at an instant, in ms (e.g. Riyadh = +3h). */
export function offsetMs(ms: number, tz: string): number {
  const p = partsInZone(ms, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000;
}

export function localDate(ms: number, tz: string): ISODate {
  const p = partsInZone(ms, tz);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

export function pad(n: number) { return String(n).padStart(2, '0'); }

export function parseDate(d: ISODate) {
  const [y, m, day] = d.split('-').map(Number);
  return { y, m, d: day };
}

/** Days since 1970-01-01 for a calendar date (zone-free). */
export function dayNumber(d: ISODate): number {
  const { y, m, d: day } = parseDate(d);
  return Math.round(Date.UTC(y, m - 1, day) / 86_400_000);
}

export function addDays(d: ISODate, n: number): ISODate {
  const ms = (dayNumber(d) + n) * 86_400_000;
  const x = new Date(ms);
  return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`;
}

/** 0 = Sunday ... 6 = Saturday */
export function weekday(d: ISODate): number {
  return ((dayNumber(d) % 7) + 7 + 4) % 7; // 1970-01-01 was a Thursday
}

/**
 * The instant at which the clock in `tz` shows `date time`.
 * - Normal case: exact.
 * - Spring-forward gap (the time does not exist): the first instant after the gap (e.g. 02:30 -> 03:00).
 * - Fall-back overlap (the time happens twice): the first of the two.
 */
export function zonedToUtc(date: ISODate, time: WallTime, tz: string): number {
  const { y, m, d } = parseDate(date);
  const [h, mi] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const want = `${date} ${time}`;
  const show = (ms: number) => { const p = partsInZone(ms, tz); return `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`; };

  const offA = offsetMs(guess - 12 * 3_600_000, tz);
  const offB = offsetMs(guess + 12 * 3_600_000, tz);
  const candidates = [guess - offA, guess - offB].filter((c) => show(c) === want);
  if (candidates.length) return Math.min(...candidates);

  // gap: find the transition between the two candidate instants
  let lo = Math.min(guess - offA, guess - offB);
  let hi = Math.max(guess - offA, guess - offB);
  const offLo = offsetMs(lo, tz);
  while (hi - lo > 60_000) {
    const mid = lo + Math.floor((hi - lo) / 2 / 60_000) * 60_000;
    if (offsetMs(mid, tz) === offLo) lo = mid; else hi = mid;
  }
  return hi;
}
