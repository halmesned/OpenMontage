import { describe, expect, it } from 'vitest';
import { doseFromRow, logDoseArgs, medicationFromRow, scheduleFromRow, scheduleToRow } from './mappers';

describe('mappers', () => {
  it('reads Postgres times and numerics', () => {
    const s = scheduleFromRow({ id: 's', medication_id: 'm', kind: 'daily', times: ['08:00:00', '20:30:00'], weekdays: null, every_n_days: null, qty_per_dose: '1.00', start_date: '2026-12-01', end_date: null, tz_mode: 'local', timezone: 'Asia/Riyadh' });
    expect(s.times).toEqual(['08:00', '20:30']);
    expect(s.qtyPerDose).toBe(1);
    expect(scheduleToRow('m', s)).toMatchObject({ medication_id: 'm', times: ['08:00', '20:30'], qty_per_dose: 1 });
  });
  it('falls back to a palette colour', () => {
    expect(medicationFromRow({ id: 'm', profile_id: 'p', name: 'x', color: '#123456', strength: '5.000', status: 'active' }).color).toBe('red');
    expect(medicationFromRow({ id: 'm', profile_id: 'p', name: 'x', color: 'blue', strength: '5.000', status: 'active' }).strength).toBe(5);
  });
  it('normalises timestamps and never sends missed', () => {
    const d = doseFromRow({ id: 'd', medication_id: 'm', schedule_id: 's', profile_id: 'p', scheduled_at: '2026-12-17 05:00:00+00', status: 'missed', actual_at: null, rescheduled_to: null, qty: '1.00', updated_at: '2026-12-17 06:01:00+00' });
    expect(d.scheduledAt).toBe('2026-12-17T05:00:00.000Z');
    expect(logDoseArgs(d).p_status).toBe('pending');
  });
});
