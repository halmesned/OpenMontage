// The data layer every screen talks to. The fake (local) implementation and the
// real Supabase one (replica-backend) share these signatures, so swapping changes no screen code.
import type { DoseEvent, Medication, Profile, Schedule } from '../domain/types';

export interface Session { userId: string; displayName: string; profile: Profile }

export type NewMedication = Omit<Medication, 'id' | 'profileId' | 'status'>;
export type NewSchedule = Omit<Schedule, 'id' | 'medicationId'>;

export interface DataLayer {
  /** 'local': name only, data on this device (vertical slice). 'email-otp': Supabase Auth with a 6-digit email code. */
  readonly authMode: 'local' | 'email-otp';
  getSession(): Promise<Session | null>;
  /** local mode only */
  signIn(displayName: string, timezone: string): Promise<Session>;
  /** email-otp mode: sends a code; creates the account on first use */
  requestCode(email: string, displayName: string, timezone: string): Promise<void>;
  /** email-otp mode: verifies the code and starts the session */
  verifyCode(email: string, code: string): Promise<Session>;
  signOut(): Promise<void>;
  /** Deletes the account and all its data (App Store guideline 5.1.1(v), PDPL). */
  deleteAccount(): Promise<void>;

  listMedications(profileId: string): Promise<Medication[]>;
  getMedication(id: string): Promise<Medication | null>;
  /** medications + schedules insert (S07) */
  createMedication(profileId: string, med: NewMedication, schedule: NewSchedule): Promise<{ medication: Medication; schedule: Schedule }>;

  listSchedules(profileId: string): Promise<Schedule[]>;
  /** dose_events in a window, by scheduled or actual time */
  listDoseEvents(profileId: string, fromIso: string, toIso: string): Promise<DoseEvent[]>;
  /** upsert on id, or on (scheduleId, scheduledAt) like the one_dose_per_slot index */
  upsertDoseEvent(ev: DoseEvent): Promise<DoseEvent>;

  /** Travel: the server plans 'local' schedules in the profile's zone, so keep it in step with the device. */
  updateTimezone(profileId: string, tz: string): Promise<void>;

  /** called after any write; returns an unsubscribe */
  subscribe(listener: () => void): () => void;
}
