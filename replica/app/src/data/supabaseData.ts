// Supabase implementation of DataLayer. Selected when EXPO_PUBLIC_SUPABASE_URL is set (see DataContext).
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { DataLayer, Session } from './DataLayer';
import { doseFromRow, logDoseArgs, medicationFromRow, medicationToRow, profileFromRow, scheduleFromRow, scheduleToRow } from './mappers';

export function createSupabaseData(url: string, anonKey: string): DataLayer {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  let channel: ReturnType<SupabaseClient['channel']> | null = null;

  async function must<T>(p: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
    const { data, error } = await p;
    if (error) throw error instanceof Error ? error : new Error(JSON.stringify(error));
    return data;
  }

  async function loadSession(): Promise<Session | null> {
    const { data } = await sb.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const prof = await must(sb.from('profiles').select('*').eq('owner_user_id', user.id).eq('relation', 'self').maybeSingle());
    const acct = await must(sb.from('app_users').select('display_name').eq('id', user.id).maybeSingle());
    if (!prof) return null;
    subscribeRealtime(prof.id);
    return { userId: user.id, displayName: acct?.display_name ?? '', profile: profileFromRow(prof) };
  }

  // Family members see each other's logs live (managers only; RLS filters the rest).
  function subscribeRealtime(profileId: string) {
    if (channel) return;
    channel = sb.channel(`doses:${profileId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dose_events', filter: `profile_id=eq.${profileId}` }, emit)
      .subscribe();
  }

  sb.auth.onAuthStateChange(() => emit());

  return {
    authMode: 'email-otp',
    getSession: loadSession,
    async signIn() { throw new Error('use requestCode / verifyCode'); },
    async requestCode(email, displayName, timezone, consentVersion) {
      // consent_version + consented_at land in auth.users.raw_user_meta_data: the record of consent at sign-up
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, data: { display_name: displayName, timezone, locale: 'ar', consent_version: consentVersion ?? null, consented_at: new Date().toISOString() } } });
      if (error) throw error;
    },
    async verifyCode(email, code) {
      const { error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) throw error;
      const s = await loadSession();
      if (!s) throw new Error('profile missing');
      emit();
      return s;
    },
    async signOut() {
      if (channel) { await sb.removeChannel(channel); channel = null; }
      await sb.auth.signOut();
      emit();
    },
    async exportMyData() {
      return JSON.stringify(await must(sb.rpc('export_my_data')), null, 2);
    },
    async deleteAccount() {
      await must(sb.rpc('delete_my_account'));
      await sb.auth.signOut({ scope: 'local' });
      emit();
    },

    async listMedications(profileId) {
      const rows = await must(sb.from('medications').select('*').eq('profile_id', profileId).neq('status', 'archived').order('name'));
      return (rows ?? []).map(medicationFromRow);
    },
    async getMedication(id) {
      const row = await must(sb.from('medications').select('*').eq('id', id).maybeSingle());
      return row ? medicationFromRow(row) : null;
    },
    async createMedication(profileId, med, schedule) {
      const m = await must(sb.from('medications').insert(medicationToRow(profileId, med)).select().single());
      try {
        const s = await must(sb.from('schedules').insert(scheduleToRow(m.id, schedule)).select().single());
        emit();
        return { medication: medicationFromRow(m), schedule: scheduleFromRow(s) };
      } catch (e) {
        await sb.from('medications').delete().eq('id', m.id); // no half-created medication
        throw e;
      }
    },
    async updateMedication(id, med, schedule) {
      const row = medicationToRow('', med); delete row.profile_id;
      await must(sb.from('medications').update(row).eq('id', id));
      const srow = scheduleToRow(id, schedule);
      const existing = await must(sb.from('schedules').select('id').eq('medication_id', id).limit(1).maybeSingle());
      if (existing) await must(sb.from('schedules').update(srow).eq('id', existing.id));
      else await must(sb.from('schedules').insert(srow));
      emit();
    },
    async deleteMedication(id) {
      await must(sb.from('medications').delete().eq('id', id));
      emit();
    },
    async refill(medicationId, profileId, qtyAdded) {
      await must(sb.from('refill_events').insert({ medication_id: medicationId, profile_id: profileId, qty_added: qtyAdded }));
      emit();
    },
    async listSchedules(profileId) {
      const rows = await must(sb.from('schedules').select('*, medications!inner(profile_id, status)').eq('medications.profile_id', profileId).eq('medications.status', 'active'));
      return (rows ?? []).map(scheduleFromRow);
    },
    async listDoseEvents(profileId, fromIso, toIso) {
      const rows = await must(sb.from('dose_events').select('*').eq('profile_id', profileId)
        .or(`and(scheduled_at.gte.${fromIso},scheduled_at.lt.${toIso}),and(scheduled_at.is.null,actual_at.gte.${fromIso},actual_at.lt.${toIso})`));
      return (rows ?? []).map(doseFromRow);
    },
    async upsertDoseEvent(ev) {
      const row = await must(sb.rpc('log_dose', logDoseArgs(ev)));
      emit();
      return doseFromRow(row as Record<string, unknown>);
    },
    async createInvite(profileId) {
      return (await must(sb.rpc('create_invite', { p_profile: profileId, p_role: 'caregiver' }))) as string;
    },
    async acceptInvite(token) {
      await must(sb.rpc('accept_invite', { p_token: token.trim() }));
      emit();
    },
    async listMembers(profileId) {
      const rows = (await must(sb.rpc('list_members', { p_profile: profileId }))) as Record<string, any>[] | null;
      return (rows ?? []).map((r) => ({ userId: r.user_id, name: r.display_name, role: r.role, visibility: r.visibility }));
    },
    async removeMember(profileId, userId) {
      await must(sb.from('profile_members').delete().eq('profile_id', profileId).eq('user_id', userId));
      emit();
    },
    async updateTimezone(profileId, tz) {
      const { data: u } = await sb.auth.getUser();
      if (!u.user) return;
      await must(sb.from('profiles').update({ timezone: tz }).eq('id', profileId));
      await must(sb.from('app_users').update({ timezone: tz }).eq('id', u.user.id));
    },
    subscribe(l) { listeners.add(l); return () => { listeners.delete(l); }; },
  };
}
