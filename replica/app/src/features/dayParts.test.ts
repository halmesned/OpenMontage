import { describe, expect, it } from 'vitest';
import { dayPart, untilLabel } from './dayParts';
import { join, split } from './clock12';

const at = (hhmm: string) => Date.parse(`2026-12-17T${hhmm}:00+03:00`);
const n = (x: number) => String(x);

describe('dayPart (Riyadh wall clock)', () => {
  it.each([['03:59', 'night'], ['04:00', 'morning'], ['11:59', 'morning'], ['12:00', 'noon'], ['14:59', 'noon'], ['15:00', 'evening'], ['20:59', 'evening'], ['21:00', 'night'], ['00:00', 'night']])('%s is %s', (t, p) => {
    expect(dayPart(at(t), 'Asia/Riyadh')).toBe(p);
  });
});

describe('untilLabel', () => {
  const now = at('10:00');
  it('past or now', () => { expect(untilLabel(now - 60_000, now, n)).toBe('الآن'); expect(untilLabel(now, now, n)).toBe('الآن'); });
  it('minutes only', () => expect(untilLabel(at('10:40'), now, n)).toBe('بعد 40 د'));
  it('whole hours', () => expect(untilLabel(at('12:00'), now, n)).toBe('بعد 2 س'));
  it('hours and minutes', () => expect(untilLabel(at('12:15'), now, n)).toBe('بعد 2 س و15 د'));
});

describe('12-hour clock parts', () => {
  it.each([['00:00', 12, 0, false], ['00:05', 12, 5, false], ['08:30', 8, 30, false], ['12:00', 12, 0, true], ['13:45', 1, 45, true], ['23:55', 11, 55, true]])('%s', (v, h12, m, pm) => {
    expect(split(v)).toEqual({ h12, m, pm });
    expect(join(h12, m, pm)).toBe(v);
  });
});
