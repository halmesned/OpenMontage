// Local-only data layer for the vertical slice: in memory, persisted to AsyncStorage.
// Replaced by the Supabase implementation in /replica-backend.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LocalOnlyError, type DataLayer, type Session } from './DataLayer';
import type { DoseEvent, Medication, Schedule } from '../domain/types';
import { uuid } from './uuid';

const KEY = 'medapp.fake.v1';

interface Store { session: Session | null; medications: Medication[]; schedules: Schedule[]; doseEvents: DoseEvent[] }
const empty = (): Store => ({ session: null, medications: [], schedules: [], doseEvents: [] });

export function createFakeData(seed?: (s: Store) => void): DataLayer {
  let store: Store | null = null;
  const listeners = new Set<() => void>();

  // Storage can be missing or throw (private mode, sandboxed preview frames): fall back to memory.
  const storage = {
    async get() { try { return await AsyncStorage.getItem(KEY); } catch { return null; } },
    async set(v: string) { try { await AsyncStorage.setItem(KEY, v); } catch { /* memory only */ } },
    async remove() { try { await AsyncStorage.removeItem(KEY); } catch { /* memory only */ } },
  };

  async function load(): Promise<Store> {
    if (store) return store;
    const raw = await storage.get();
    store = raw ? (JSON.parse(raw) as Store) : empty();
    if (!raw && seed) seed(store);
    return store;
  }
  async function save() {
    if (store) await storage.set(JSON.stringify(store));
    listeners.forEach((l) => l());
  }

  return {
    authMode: 'local' as const,
    async requestCode() { throw new Error('not available in local mode'); },
    async verifyCode() { throw new Error('not available in local mode'); },
    async deleteAccount() { store = empty(); await storage.remove(); listeners.forEach((l) => l()); },
    async exportMyData() { const s = await load(); return JSON.stringify({ exported_at: new Date().toISOString(), ...s }, null, 2); },
    async getSession() { return (await load()).session; },
    async signIn(displayName, timezone) {
      const s = await load();
      const userId = uuid();
      s.session = { userId, displayName, profile: { id: uuid(), ownerUserId: userId, name: displayName, relation: 'self', timezone } };
      await save();
      return s.session;
    },
    async signOut() { store = empty(); await storage.remove(); listeners.forEach((l) => l()); },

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

    async updateMedication(id, med, schedule) {
      const s = await load();
      const m = s.medications.find((x) => x.id === id);
      if (!m) throw new Error('not found');
      Object.assign(m, med);
      const i = s.schedules.findIndex((x) => x.medicationId === id);
      const next: Schedule = { ...schedule, id: i >= 0 ? s.schedules[i].id : uuid(), medicationId: id };
      if (i >= 0) s.schedules[i] = next; else s.schedules.push(next);
      // same rule as the drop_stale_pending trigger
      const now = Date.now();
      s.doseEvents = s.doseEvents.filter((e) => !(e.scheduleId === next.id && e.status === 'pending' && e.scheduledAt && Date.parse(e.scheduledAt) > now));
      await save();
    },
    async deleteMedication(id) {
      const s = await load();
      s.medications = s.medications.filter((m) => m.id !== id);
      s.schedules = s.schedules.filter((x) => x.medicationId !== id);
      s.doseEvents = s.doseEvents.filter((e) => e.medicationId !== id);
      await save();
    },
    async refill(medicationId, _profileId, qtyAdded) {
      const s = await load();
      const m = s.medications.find((x) => x.id === medicationId);
      if (!m || !(qtyAdded > 0)) throw new Error('bad refill');
      m.stockQty = (m.stockQty ?? 0) + qtyAdded;
      await save();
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
    async createInvite() { throw new LocalOnlyError(); },
    async acceptInvite() { throw new LocalOnlyError(); },
    async listMembers() { return []; },
    async removeMember() { throw new LocalOnlyError(); },
    async updateTimezone(_profileId, tz) { const s = await load(); if (s.session && s.session.profile.timezone !== tz) { s.session.profile.timezone = tz; await save(); } },
    subscribe(l) { listeners.add(l); return () => { listeners.delete(l); }; },
  };
}
