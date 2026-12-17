// Web: no system notifications in the vertical slice. Same API as reminders.native.ts.
import type { TimelineRow } from '../domain/schedule';
import type { Medication } from '../domain/types';

export async function setupReminders(_onTake: (scheduleId: string, scheduledAt: number, medicationId: string, qty: number) => void): Promise<() => void> {
  return () => {};
}
export async function replanReminders(_rows: TimelineRow[], _meds: Map<string, Medication>, _tz: string): Promise<number> {
  return 0;
}
