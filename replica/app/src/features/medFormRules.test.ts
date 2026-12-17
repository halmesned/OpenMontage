import { describe, expect, it } from 'vitest';
import { positive, validateMedForm } from './medFormRules';
import { scheduleLabel } from './scheduleLabel';
import { days } from '../i18n/ar';

const base = { name: 'دواء', strength: '', kind: 'daily' as const, times: ['08:00'], weekdays: [], everyN: '2', qty: '1', stock: '', threshold: '' };

describe('medication form rules', () => {
  it('reads Arabic and Western digits', () => {
    expect(positive('٢٫٥')).toBe(2.5);
    expect(positive('30')).toBe(30);
    expect(positive('0')).toBeNull();
    expect(positive('')).toBeNull();
    expect(positive('abc')).toBeNull();
  });
  it('accepts a valid daily form', () => expect(validateMedForm(base).ok).toBe(true));
  it('needs a name', () => expect(validateMedForm({ ...base, name: '  ' }).errors.name).toBeTruthy());
  it('rejects a bad time', () => expect(validateMedForm({ ...base, times: ['08:00', '25:99'] }).errors.time1).toBeTruthy());
  it('weekdays needs at least one day', () => {
    expect(validateMedForm({ ...base, kind: 'weekdays' }).errors.weekdays).toBeTruthy();
    expect(validateMedForm({ ...base, kind: 'weekdays', weekdays: [5] }).ok).toBe(true);
  });
  it('every N days takes a whole number 2..90 (DB allows up to 365)', () => {
    expect(validateMedForm({ ...base, kind: 'every_n_days', everyN: '1' }).errors.everyN).toBeTruthy();
    expect(validateMedForm({ ...base, kind: 'every_n_days', everyN: '2.5' }).errors.everyN).toBeTruthy();
    expect(validateMedForm({ ...base, kind: 'every_n_days', everyN: '٣' }).ok).toBe(true);
  });
  it('as needed ignores the times', () => expect(validateMedForm({ ...base, kind: 'as_needed', times: ['bad'] }).ok).toBe(true));
  it('rejects a zero dose quantity', () => expect(validateMedForm({ ...base, qty: '0' }).errors.qty).toBeTruthy());
});

describe('scheduleLabel', () => {
  const s = { id: 's', medicationId: 'm', times: ['08:00'], weekdays: null, everyNDays: null, qtyPerDose: 1, startDate: '2026-01-01', endDate: null, tzMode: 'local' as const, timezone: 'Asia/Riyadh' };
  it('labels each kind', () => {
    expect(scheduleLabel({ ...s, kind: 'daily' })).toContain('يوميًا');
    expect(scheduleLabel({ ...s, kind: 'weekdays', weekdays: [5] })).toContain('الجمعة');
    expect(scheduleLabel({ ...s, kind: 'every_n_days', everyNDays: 3 })).toContain('٣');
    expect(scheduleLabel({ ...s, kind: 'as_needed' })).toContain('عند الحاجة');
  });
});

describe('Arabic day counts', () => {
  it('uses أيام for 3..10 and يومًا from 11', () => {
    expect(days(7)).toBe('٧ أيام');
    expect(days(10)).toBe('١٠ أيام');
    expect(days(30)).toBe('٣٠ يومًا');
  });
});
