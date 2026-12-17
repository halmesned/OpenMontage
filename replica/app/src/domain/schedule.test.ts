import { describe, expect, it } from 'vitest';
import { adherence, effectiveStatus, isDoseDay, occurrences, planReminders, timeline } from './schedule';
import { addDays, localDate, weekday, zonedToUtc } from './time';
import type { DoseEvent, Schedule } from './types';

const base: Schedule = {
  id: 's1', medicationId: 'm1', kind: 'daily', times: ['08:00', '20:00'], weekdays: null, everyNDays: null,
  qtyPerDose: 1, startDate: '2026-12-01', endDate: null, tzMode: 'local', timezone: 'Asia/Riyadh',
};
const H = 3_600_000;

describe('time', () => {
  it('Riyadh is UTC+3 with no DST', () => {
    expect(new Date(zonedToUtc('2026-12-17', '08:00', 'Asia/Riyadh')).toISOString()).toBe('2026-12-17T05:00:00.000Z');
    expect(new Date(zonedToUtc('2026-07-17', '08:00', 'Asia/Riyadh')).toISOString()).toBe('2026-07-17T05:00:00.000Z');
  });
  it('spring-forward gap moves 02:30 to 03:00 (New York, 2026-03-08)', () => {
    expect(new Date(zonedToUtc('2026-03-08', '02:30', 'America/New_York')).toISOString()).toBe('2026-03-08T07:00:00.000Z');
  });
  it('fall-back overlap takes the first 01:30 (New York, 2026-11-01)', () => {
    expect(new Date(zonedToUtc('2026-11-01', '01:30', 'America/New_York')).toISOString()).toBe('2026-11-01T05:30:00.000Z');
  });
  it('weekday and date maths', () => {
    expect(weekday('2026-12-17')).toBe(4); // Thursday
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(localDate(Date.parse('2026-12-17T22:30:00Z'), 'Asia/Riyadh')).toBe('2026-12-18');
  });
});

describe('occurrences', () => {
  const day = [zonedToUtc('2026-12-17', '00:00', 'Asia/Riyadh'), zonedToUtc('2026-12-18', '00:00', 'Asia/Riyadh')] as const;
  it('daily twice a day', () => {
    const o = occurrences([base], day[0], day[1], 'Asia/Riyadh');
    expect(o.map((x) => new Date(x.scheduledAt).toISOString())).toEqual(['2026-12-17T05:00:00.000Z', '2026-12-17T17:00:00.000Z']);
  });
  it('weekdays only on chosen days', () => {
    const s: Schedule = { ...base, kind: 'weekdays', weekdays: [0, 2] };
    expect(isDoseDay(s, '2026-12-20')).toBe(true); // Sunday
    expect(isDoseDay(s, '2026-12-17')).toBe(false); // Thursday
  });
  it('every 3 days from the start date', () => {
    const s: Schedule = { ...base, kind: 'every_n_days', everyNDays: 3 };
    expect(['2026-12-01', '2026-12-02', '2026-12-04'].map((d) => isDoseDay(s, d))).toEqual([true, false, true]);
  });
  it('respects start and end dates; as-needed has no occurrences', () => {
    expect(isDoseDay({ ...base, endDate: '2026-12-10' }, '2026-12-11')).toBe(false);
    expect(isDoseDay(base, '2026-11-30')).toBe(false);
    expect(occurrences([{ ...base, kind: 'as_needed' }], day[0], day[1], 'Asia/Riyadh')).toEqual([]);
  });
  it('local mode follows the traveller; fixed mode keeps home time', () => {
    const londonDay = [zonedToUtc('2026-12-17', '00:00', 'Europe/London'), zonedToUtc('2026-12-18', '00:00', 'Europe/London')];
    const local = occurrences([base], londonDay[0], londonDay[1], 'Europe/London');
    expect(new Date(local[0].scheduledAt).toISOString()).toBe('2026-12-17T08:00:00.000Z');
    const fixed = occurrences([{ ...base, tzMode: 'fixed' }], londonDay[0], londonDay[1], 'Europe/London');
    expect(new Date(fixed[0].scheduledAt).toISOString()).toBe('2026-12-17T05:00:00.000Z');
  });
});

describe('timeline and adherence', () => {
  const from = Date.parse('2026-12-16T21:00:00Z');
  const to = from + 24 * H;
  const occ = occurrences([base], from, to, 'Asia/Riyadh');
  const ev = (over: Partial<DoseEvent>): DoseEvent => ({
    id: 'e1', medicationId: 'm1', scheduleId: 's1', profileId: 'p1', scheduledAt: '2026-12-17T05:00:00.000Z',
    status: 'taken', actualAt: '2026-12-17T05:04:00.000Z', rescheduledTo: null, qty: 1, updatedAt: '2026-12-17T05:04:00.000Z', ...over,
  });

  it('merges a logged dose with its slot, the other stays pending', () => {
    const rows = timeline(occ, [ev({})], Date.parse('2026-12-17T10:00:00Z'), from, to);
    expect(rows.map((r) => r.status)).toEqual(['taken', 'pending']);
  });
  it('an unlogged dose becomes missed after the grace period', () => {
    expect(effectiveStatus(Date.parse('2026-12-17T05:00:00Z'), null, Date.parse('2026-12-17T05:59:00Z'))).toBe('pending');
    expect(effectiveStatus(Date.parse('2026-12-17T05:00:00Z'), null, Date.parse('2026-12-17T06:01:00Z'))).toBe('missed');
  });
  it('a rescheduled dose shows at its new time and is missed only after it', () => {
    const rows = timeline(occ, [ev({ status: 'rescheduled', actualAt: null, rescheduledTo: '2026-12-17T09:00:00.000Z' })], Date.parse('2026-12-17T08:00:00Z'), from, to);
    expect(rows[0].status).toBe('rescheduled');
    expect(new Date(rows[0].at).toISOString()).toBe('2026-12-17T09:00:00.000Z');
  });
  it('unscheduled doses appear in the timeline', () => {
    const rows = timeline([], [ev({ id: 'x', scheduleId: null, scheduledAt: null })], Date.parse('2026-12-17T10:00:00Z'), from, to);
    expect(rows).toHaveLength(1);
  });
  it('adherence matches the SQL definition', () => {
    expect(adherence([{ status: 'taken' }, { status: 'missed' }, { status: 'pending' }])).toEqual({ taken: 1, missed: 1, skipped: 0, pct: 50 });
    expect(adherence([]).pct).toBeNull();
  });
  it('plans at most 60 future reminders', () => {
    const many = occurrences([{ ...base, times: ['06:00', '10:00', '14:00', '18:00', '22:00'] }], from, from + 30 * 24 * H, 'Asia/Riyadh');
    const rows = timeline(many, [], from, from, from + 30 * 24 * H);
    expect(planReminders(rows, from)).toHaveLength(60);
  });
});
