// The data layer every screen talks to. The fake (local) implementation and the
// real Supabase one (replica-backend) share these signatures, so swapping changes no screen code.
import type { DoseEvent, Medication, Profile, Schedule } from '../domain/types';

export interface Session { userId: string; displayName: string; profile: Profile }

export interface Member { userId: string; name: string; role: 'manager' | 'caregiver'; visibility: 'alerts_only' | 'full' }

export type NewMedication = Omit<Medication, 'id' | 'profileId' | 'status'>;
export type NewSchedule = Omit<Schedule, 'id' | 'medicationId'>;

export interface DataLayer {
  /** 'local': name only, data on this device (vertical slice). 'email-otp': Supabase Auth with a 6-digit email code. */
  readonly authMode: 'local' | 'email-otp';
  getSession(): Promise<Session | null>;
  /** local mode only */
  signIn(displayName: string, timezone: string): Promise<Session>;
  /** email-otp mode: sends a code; creates the account on first use */
  requestCode(email: string, displayName: string, timezone: string, consentVersion?: string): Promise<void>;
  /** email-otp mode: verifies the code and starts the session */
  verifyCode(email: string, code: string): Promise<Session>;
  signOut(): Promise<void>;
  /** Deletes the account and all its data (App Store guideline 5.1.1(v), PDPL). */
  deleteAccount(): Promise<void>;
  /** Everything the account holds, as JSON text (PDPL right of access and copy). */
  exportMyData(): Promise<string>;
  /** requestCode carries the accepted policy version so the server keeps a record of consent. */

  listMedications(profileId: string): Promise<Medication[]>;
  getMedication(id: string): Promise<Medication | null>;
  /** medications + schedules insert (S07) */
  createMedication(profileId: string, med: NewMedication, schedule: NewSchedule): Promise<{ medication: Medication; schedule: Schedule }>;

  /** S08 edit: medication fields and its schedule, in place. The server drops stale pending slots (migration 5). */
  updateMedication(id: string, med: NewMedication, schedule: NewSchedule): Promise<void>;
  /** Removes the medication with its schedule and dose history (cascade). */
  deleteMedication(id: string): Promise<void>;
  /** S11 refill: adds to stock (refill_events insert; a trigger updates medications.stock_qty). */
  refill(medicationId: string, profileId: string, qtyAdded: number): Promise<void>;

  listSchedules(profileId: string): Promise<Schedule[]>;
  /** dose_events in a window, by scheduled or actual time */
  listDoseEvents(profileId: string, fromIso: string, toIso: string): Promise<DoseEvent[]>;
  /** upsert on id, or on (scheduleId, scheduledAt) like the one_dose_per_slot index */
  upsertDoseEvent(ev: DoseEvent): Promise<DoseEvent>;

  /** S14 caregivers. Need an account: in 'local' mode these throw LocalOnlyError. */
  createInvite(profileId: string): Promise<string>;
  acceptInvite(token: string): Promise<void>;
  listMembers(profileId: string): Promise<Member[]>;
  removeMember(profileId: string, userId: string): Promise<void>;

  /** Travel: the server plans 'local' schedules in the profile's zone, so keep it in step with the device. */
  updateTimezone(profileId: string, tz: string): Promise<void>;

  /** called after any write; returns an unsubscribe */
  subscribe(listener: () => void): () => void;
}

/** Thrown by features that need a server account while the app runs on local data. */
export class LocalOnlyError extends Error { constructor() { super('needs an account'); this.name = 'LocalOnlyError'; } }
