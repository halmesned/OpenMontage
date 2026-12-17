// Pure rules of the medication form, kept apart from the component so they run in unit tests.
import type { NewMedication, NewSchedule } from '../data/DataLayer';
import type { ScheduleKind } from '../domain/types';
import { t } from '../i18n/ar';
import { parseWallTime, toWesternDigits } from '../i18n/format';

/** Positive number from Arabic or Western digits, or null. */
export function positive(s: string): number | null {
  const v = Number(toWesternDigits(s.trim()).replace('٫', '.'));
  return s.trim() && Number.isFinite(v) && v > 0 ? v : null;
}

export interface MedFormValue { med: NewMedication; schedule: NewSchedule }

/** Validates the raw fields; returns errors keyed by field, or the values to save. */
export function validateMedForm(f: {
  name: string; strength: string; kind: ScheduleKind; times: string[]; weekdays: number[]; everyN: string; qty: string; stock: string; threshold: string;
}): { errors: Record<string, string>; ok: boolean } {
  const e: Record<string, string> = {};
  if (!f.name.trim()) e.name = t.addMed.nameError;
  if (f.strength.trim() && positive(f.strength) == null) e.strength = t.addMed.strengthError;
  if (f.kind !== 'as_needed') {
    f.times.forEach((x, i) => { if (!parseWallTime(x)) e[`time${i}`] = t.addMed.timeError; });
    if (!f.times.length) e.time0 = t.addMed.timeError;
  }
  if (f.kind === 'weekdays' && !f.weekdays.length) e.weekdays = t.addMed.weekdaysError;
  if (f.kind === 'every_n_days') { const n = positive(f.everyN); if (n == null || !Number.isInteger(n) || n < 2 || n > 90) e.everyN = t.addMed.everyNError; }
  if (positive(f.qty) == null) e.qty = t.addMed.strengthError;
  if (f.stock.trim() && (positive(f.stock) == null)) e.stock = t.addMed.strengthError;
  if (f.threshold.trim() && positive(f.threshold) == null) e.threshold = t.addMed.strengthError;
  return { errors: e, ok: Object.keys(e).length === 0 };
}

