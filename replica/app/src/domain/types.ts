// Mirrors replica/schema.sql. Field names are camelCase versions of the columns.
import type { PillColor } from '../theme/tokens';

export type ISODate = string; // 'YYYY-MM-DD'
export type WallTime = string; // 'HH:MM', 24h, local wall-clock

export type MedForm = 'pill' | 'capsule' | 'liquid' | 'injection' | 'inhaler' | 'drops' | 'cream' | 'patch' | 'spray' | 'other';
export type StrengthUnit = 'mg' | 'mcg' | 'g' | 'ml' | 'iu' | 'unit' | '%' | 'puff' | 'drop' | 'other';

export interface Profile {
  id: string;
  ownerUserId: string;
  name: string;
  relation: 'self' | 'child' | 'parent' | 'partner' | 'other';
  timezone: string;
}

export interface Medication {
  id: string;
  profileId: string;
  name: string;
  strength: number | null;
  strengthUnit: StrengthUnit | null;
  form: MedForm;
  color: PillColor;
  instructions: string;
  stockQty: number | null;
  refillThreshold: number | null;
  status: 'active' | 'paused' | 'archived';
}

export type ScheduleKind = 'daily' | 'weekdays' | 'every_n_days' | 'as_needed';

export interface Schedule {
  id: string;
  medicationId: string;
  kind: ScheduleKind;
  times: WallTime[];
  weekdays: number[] | null; // 0 = Sunday
  everyNDays: number | null;
  qtyPerDose: number;
  startDate: ISODate;
  endDate: ISODate | null;
  tzMode: 'local' | 'fixed';
  timezone: string; // used when tzMode = 'fixed'
}

export type DoseStatus = 'pending' | 'taken' | 'skipped' | 'missed' | 'rescheduled';

export interface DoseEvent {
  id: string; // generated on the device; upsert key
  medicationId: string;
  scheduleId: string | null; // null = unscheduled dose
  profileId: string;
  scheduledAt: string | null; // ISO UTC
  status: DoseStatus;
  actualAt: string | null;
  rescheduledTo: string | null;
  qty: number;
  updatedAt: string;
}

export interface Occurrence {
  scheduleId: string;
  medicationId: string;
  scheduledAt: number; // epoch ms UTC
  qty: number;
}
