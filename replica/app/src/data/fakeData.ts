// Local-only data layer for the vertical slice: in memory, persisted to AsyncStorage.
// Replaced by the Supabase implementation in /replica-backend.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { DataLayer, Session } from './DataLayer';
import type { DoseEvent, Medication, Schedule } from '../domain/types';
import { uuid } from './uuid';

const KEY = 'medapp.fake.v1';

interface Store { session: Session | null; medications: Medication[]; schedules: Schedule[]; doseEvents: DoseEvent[] }
const empty = (): Store => ({ session: null, medications: [], schedules: [], doseEvents: [] });

export function createFakeData(seed?: (s: Store) => void): DataLayer {
  let store: Store | null = null;
  const listeners = new Set<() => void>();

  async function load(): Promise<Store> {
    if (store) return store;
    const raw = await AsyncStorage.getItem(KEY);
    store = raw ? (JSON.parse(raw) as Store) : empty();
    if (!raw && seed) seed(store);
    return store;
  }
  async function save() {
    if (store) await AsyncStorage.setItem(KEY, JSON.stringify(store));
    listeners.forEach((l) => l());
  }

  return {
    authMode: 'local' as const,
    async requestCode() { throw new Error('not available in local mode'); },
    async verifyCode() { throw new Error('not available in local mode'); },
    async deleteAccount() { store = empty(); await AsyncStorage.removeItem(KEY); listeners.forEach((l) => l()); },
    async getSession() { return (await load()).session; },
    async signIn(displayName, timezone) {
      const s = await load();
      const userId = uuid();
      s.session = { userId, displayName, profile: { id: uuid(), ownerUserId: userId, name: displayName, relation: 'self', timezone } };
      await save();
      return s.session;
    },
    async signOut() { store = empty(); await AsyncStorage.removeItem(KEY); listeners.forEach((l) => l()); },

    async listMedications(profileId) {
      return (await load()).medications.filter((m) => m.profileId === profileId && m.status !== 'archived').sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    },
    async getMedication(id) { return (await load()).medications.find((m) => m.id === id) ?? null; },
    async createMedication(profileId, med, schedule) {
      const s = await load();
      const medication: Medication = { ...med, id: uuid(), profileId, status: 'active' };
      const sch: Schedule = { ...schedule, id: uuid(), medicationId: medication.id };
      s.medications.push(medication);
      s.schedules.push(sch);
      await save();
      return { medication, schedule: sch };
    },

    async listSchedules(profileId) {
      const s = await load();
      const ids = new Set(s.medications.filter((m) => m.profileId === profileId && m.status === 'active').map((m) => m.id));
      return s.schedules.filter((x) => ids.has(x.medicationId));
    },
    async listDoseEvents(profileId, fromIso, toIso) {
      const from = Date.parse(fromIso), to = Date.parse(toIso);
      return (await load()).doseEvents.filter((e) => {
        if (e.profileId !== profileId) return false;
        const at = Date.parse(e.scheduledAt ?? e.actualAt ?? e.updatedAt);
        return at >= from && at < to;
      });
    },
    async upsertDoseEvent(ev) {
      const s = await load();
      const i = s.doseEvents.findIndex((e) => e.id === ev.id || (ev.scheduleId && e.scheduleId === ev.scheduleId && e.scheduledAt === ev.scheduledAt));
      const prev = i >= 0 ? s.doseEvents[i] : null;
      const next = { ...ev, id: prev?.id ?? ev.id, updatedAt: new Date().toISOString() };
      if (i >= 0) s.doseEvents[i] = next; else s.doseEvents.push(next);
      // stock follows doses (same rule as the SQL trigger)
      const med = s.medications.find((m) => m.id === ev.medicationId);
      if (med && med.stockQty != null) {
        if (prev?.status === 'taken' && next.status !== 'taken') med.stockQty += prev.qty;
        if (next.status === 'taken' && prev?.status !== 'taken') med.stockQty = Math.max(0, med.stockQty - next.qty);
      }
      await save();
      return next;
    },
    async updateTimezone(_profileId, tz) { const s = await load(); if (s.session && s.session.profile.timezone !== tz) { s.session.profile.timezone = tz; await save(); } },
    subscribe(l) { listeners.add(l); return () => { listeners.delete(l); }; },
  };
}
