import type { DoseEvent, DoseStatus, ISODate, Occurrence, Schedule } from './types';
import { addDays, dayNumber, localDate, weekday, zonedToUtc } from './time';

/** Minutes after the scheduled time before an unlogged dose counts as missed (architecture.md: 60). */
export const MISSED_GRACE_MIN = 60;

export function scheduleZone(s: Schedule, deviceTz: string): string {
  return s.tzMode === 'fixed' ? s.timezone : deviceTz;
}

export function isDoseDay(s: Schedule, date: ISODate): boolean {
  if (s.kind === 'as_needed') return false;
  if (date < s.startDate) return false;
  if (s.endDate && date > s.endDate) return false;
  if (s.kind === 'daily') return true;
  if (s.kind === 'weekdays') return (s.weekdays ?? []).includes(weekday(date));
  if (s.kind === 'every_n_days') {
    const n = s.everyNDays ?? 1;
    return (dayNumber(date) - dayNumber(s.startDate)) % n === 0;
  }
  return false;
}

/** Every scheduled dose in [fromMs, toMs). */
export function occurrences(schedules: Schedule[], fromMs: number, toMs: number, deviceTz: string): Occurrence[] {
  const out: Occurrence[] = [];
  for (const s of schedules) {
    if (s.kind === 'as_needed') continue;
    const tz = scheduleZone(s, deviceTz);
    const last = addDays(localDate(toMs, tz), 1);
    for (let d = addDays(localDate(fromMs, tz), -1); d <= last; d = addDays(d, 1)) {
      if (!isDoseDay(s, d)) continue;
      for (const t of s.times) {
        const at = zonedToUtc(d, t, tz);
        if (at >= fromMs && at < toMs) out.push({ scheduleId: s.id, medicationId: s.medicationId, scheduledAt: at, qty: s.qtyPerDose });
      }
    }
  }
  return out.sort((a, b) => a.scheduledAt - b.scheduledAt);
}

export function occurrenceKey(o: { scheduleId: string | null; scheduledAt: number | string | null }): string {
  const at = typeof o.scheduledAt === 'string' ? Date.parse(o.scheduledAt) : o.scheduledAt;
  return `${o.scheduleId}@${at}`;
}

export interface TimelineRow {
  key: string;
  occurrence: Occurrence | null;
  event: DoseEvent | null;
  medicationId: string;
  at: number; // when it is shown (scheduled, rescheduled or actual time)
  status: DoseStatus;
}

/** Merge planned doses with what was logged, for one window (usually one local day). */
export function timeline(occ: Occurrence[], events: DoseEvent[], now: number, fromMs: number, toMs: number): TimelineRow[] {
  const byKey = new Map<string, DoseEvent>();
  for (const e of events) if (e.scheduleId && e.scheduledAt) byKey.set(occurrenceKey(e), e);
  const rows: TimelineRow[] = occ.map((o) => {
    const key = occurrenceKey(o);
    const ev = byKey.get(key) ?? null;
    byKey.delete(key);
    return { key, occurrence: o, event: ev, medicationId: o.medicationId, at: displayTime(o.scheduledAt, ev), status: effectiveStatus(o.scheduledAt, ev, now) };
  });
  // unscheduled doses and logged doses whose schedule changed since
  for (const e of events) {
    if (e.scheduleId && e.scheduledAt && !byKey.has(occurrenceKey(e))) continue;
    const at = Date.parse(e.actualAt ?? e.scheduledAt ?? e.updatedAt);
    if (at < fromMs || at >= toMs) continue;
    rows.push({ key: e.id, occurrence: null, event: e, medicationId: e.medicationId, at, status: e.status });
  }
  return rows.sort((a, b) => a.at - b.at);
}

function displayTime(scheduledAt: number, ev: DoseEvent | null): number {
  if (ev?.status === 'rescheduled' && ev.rescheduledTo) return Date.parse(ev.rescheduledTo);
  return scheduledAt;
}

export function effectiveStatus(scheduledAt: number, ev: DoseEvent | null, now: number): DoseStatus {
  if (ev && ev.status !== 'pending' && ev.status !== 'rescheduled') return ev.status;
  const due = ev?.status === 'rescheduled' && ev.rescheduledTo ? Date.parse(ev.rescheduledTo) : scheduledAt;
  return now > due + MISSED_GRACE_MIN * 60_000 ? 'missed' : ev?.status === 'rescheduled' ? 'rescheduled' : 'pending';
}

export interface Adherence { taken: number; missed: number; skipped: number; pct: number | null }

/** Same definition as the SQL function adherence(): taken / (taken + missed + skipped). */
export function adherence(rows: { status: DoseStatus }[]): Adherence {
  let taken = 0, missed = 0, skipped = 0;
  for (const r of rows) {
    if (r.status === 'taken') taken++;
    else if (r.status === 'missed') missed++;
    else if (r.status === 'skipped') skipped++;
  }
  const total = taken + missed + skipped;
  return { taken, missed, skipped, pct: total ? Math.round((1000 * taken) / total) / 10 : null };
}

/**
 * Which local notifications to keep scheduled. iOS keeps at most 64 pending;
 * we use up to `limit` (60) of the soonest pending doses, re-planned on every app open and change.
 */
export function planReminders(rows: TimelineRow[], now: number, limit = 60): TimelineRow[] {
  return rows.filter((r) => (r.status === 'pending' || r.status === 'rescheduled') && r.at > now).slice(0, limit);
}
