// Row <-> domain mapping for the Supabase data layer (snake_case columns, camelCase domain).
import type { DoseEvent, Medication, Profile, Schedule } from '../domain/types';
import type { PillColor } from '../theme/tokens';
import { tokens } from '../theme/tokens';

type Row = Record<string, any>;
const num = (v: unknown): number | null => (v == null ? null : Number(v));
const hhmm = (t: string) => t.slice(0, 5); // Postgres time '08:00:00' -> '08:00'

export function profileFromRow(r: Row): Profile {
  return { id: r.id, ownerUserId: r.owner_user_id, name: r.name, relation: r.relation, timezone: r.timezone };
}

export function medicationFromRow(r: Row): Medication {
  const color = (r.color in tokens.pill ? r.color : 'red') as PillColor;
  return {
    id: r.id, profileId: r.profile_id, name: r.name, strength: num(r.strength), strengthUnit: r.strength_unit, form: r.form,
    color, instructions: r.instructions ?? '', stockQty: num(r.stock_qty), refillThreshold: num(r.refill_threshold), status: r.status,
  };
}
export function medicationToRow(profileId: string, m: Omit<Medication, 'id' | 'profileId' | 'status'>): Row {
  return {
    profile_id: profileId, name: m.name, strength: m.strength, strength_unit: m.strengthUnit, form: m.form, color: m.color,
    instructions: m.instructions, stock_qty: m.stockQty, refill_threshold: m.refillThreshold,
  };
}

export function scheduleFromRow(r: Row): Schedule {
  return {
    id: r.id, medicationId: r.medication_id, kind: r.kind, times: (r.times ?? []).map(hhmm), weekdays: r.weekdays,
    everyNDays: r.every_n_days, qtyPerDose: Number(r.qty_per_dose), startDate: r.start_date, endDate: r.end_date,
    tzMode: r.tz_mode, timezone: r.timezone,
  };
}
export function scheduleToRow(medicationId: string, s: Omit<Schedule, 'id' | 'medicationId'>): Row {
  return {
    medication_id: medicationId, kind: s.kind, times: s.times, weekdays: s.weekdays, every_n_days: s.everyNDays,
    qty_per_dose: s.qtyPerDose, start_date: s.startDate, end_date: s.endDate, tz_mode: s.tzMode, timezone: s.timezone,
  };
}

const iso = (v: string | null) => (v ? new Date(v).toISOString() : null);
export function doseFromRow(r: Row): DoseEvent {
  return {
    id: r.id, medicationId: r.medication_id, scheduleId: r.schedule_id, profileId: r.profile_id,
    scheduledAt: iso(r.scheduled_at), status: r.status, actualAt: iso(r.actual_at), rescheduledTo: iso(r.rescheduled_to),
    qty: Number(r.qty), updatedAt: iso(r.updated_at) ?? new Date().toISOString(),
  };
}
/** Arguments of the log_dose() SQL function. 'missed' is decided by the server only. */
export function logDoseArgs(e: DoseEvent): Row {
  return {
    p_client_id: e.id, p_medication: e.medicationId, p_schedule: e.scheduleId, p_scheduled_at: e.scheduledAt,
    p_status: e.status === 'missed' ? 'pending' : e.status, p_actual_at: e.actualAt, p_rescheduled_to: e.rescheduledTo, p_qty: e.qty,
  };
}
