import { describe, expect, it } from 'vitest';
import { parseWallTime, timeOf, toWesternDigits } from './format';
describe('format', () => {
  it('reads both digit sets', () => {
    expect(toWesternDigits('٠٨:٣٠')).toBe('08:30');
    expect(parseWallTime('٨:٣٠')).toBe('08:30');
    expect(parseWallTime('25:00')).toBeNull();
    expect(parseWallTime('abc')).toBeNull();
  });
  it('formats time in Arabic for Riyadh', () => {
    expect(timeOf(Date.parse('2026-12-17T05:20:00Z'), 'Asia/Riyadh')).toMatch(/٨:٢٠/);
  });
});
