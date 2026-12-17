// S06 Medication page: next dose, schedule, stock with refill, log a dose now, edit, delete.
import { useState } from 'react';
import { View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useData, useQuery } from '../../data/DataContext';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { PillArt } from '../../ui/PillArt';
import { Button } from '../../ui/Button';
import { TextField } from '../../ui/TextField';
import { SkeletonRows } from '../../ui/Skeleton';
import { uuid } from '../../data/uuid';
import { occurrences } from '../../domain/schedule';
import { scheduleLabel } from '../../features/scheduleLabel';
import { positive } from '../../features/MedForm';
import { tokens } from '../../theme/tokens';
import { t } from '../../i18n/ar';
import { dayTitle, deviceTimeZone, num, timeOf } from '../../i18n/format';

export default function MedDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, session } = useData();
  const pid = session?.profile.id ?? '';
  const [refilling, setRefilling] = useState(false);
  const [refillQty, setRefillQty] = useState('');
  const [refillError, setRefillError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const { value, loading } = useQuery(async () => {
    const [m, schedules, events] = await Promise.all([data.getMedication(id), data.listSchedules(pid), data.listDoseEvents(pid, new Date(Date.now() - 30 * 864e5).toISOString(), new Date(Date.now() + 864e5).toISOString())]);
    const last = events.filter((e) => e.medicationId === id && e.status === 'taken' && e.actualAt).sort((a, b) => Date.parse(b.actualAt!) - Date.parse(a.actualAt!))[0];
    return { m, s: schedules.find((x) => x.medicationId === id), last };
  }, [id, pid]);
  const tz = deviceTimeZone();
  if (loading && !value) return <Screen><SkeletonRows /></Screen>;
  if (!value?.m) return <Screen><Text color="text-muted">{t.medDetail.notFound}</Text></Screen>;
  const { m, s, last } = value;
  const next = s ? occurrences([s], Date.now(), Date.now() + 100 * 864e5, tz)[0] : undefined;
  const low = m.stockQty != null && m.refillThreshold != null && m.stockQty <= m.refillThreshold;
  const row = (label: string, v: string, warn?: string) => (
    <View style={{ gap: 2, borderBottomWidth: 1, borderBottomColor: tokens.color.border, paddingBottom: tokens.space[3] }}>
      <Text variant="xs" color="text-muted">{label}</Text><Text>{v}</Text>
      {warn ? <Text variant="xs" color="danger">{warn}</Text> : null}
    </View>
  );

  async function logNow() {
    if (!session) return;
    const nowIso = new Date().toISOString();
    setBusy(true);
    try {
      await data.upsertDoseEvent({ id: uuid(), medicationId: id, scheduleId: null, profileId: pid, scheduledAt: null, status: 'taken', actualAt: nowIso, rescheduledTo: null, qty: s?.qtyPerDose ?? 1, updatedAt: nowIso });
      setNote(t.medDetail.extraDone);
    } catch { setNote(t.error.generic); } finally { setBusy(false); }
  }
  async function saveRefill() {
    const n = positive(refillQty);
    if (n == null) { setRefillError(t.addMed.strengthError); return; }
    // read the stock before the write: the save triggers a re-query, so m may already hold the new value after await
    const after = (m.stockQty ?? 0) + n;
    setBusy(true);
    try { await data.refill(id, pid, n); setRefilling(false); setRefillQty(''); setRefillError(null); setNote(t.medDetail.refillDone(num(after))); }
    catch { setRefillError(t.error.generic); } finally { setBusy(false); }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: m.name }} />
      <Card style={{ alignItems: 'center' }}>
        <PillArt color={m.color} form={m.form} size={72} />
        <Text variant="lg" style={{ textAlign: 'center' }}>{m.name}{m.strength ? ` ${num(m.strength)} ${t.medDetail.mg}` : ''}</Text>
        <Text variant="sm" color="text-muted">{t.medDetail.nextDose}: {next ? `${timeOf(next.scheduledAt, tz)} · ${dayTitle(next.scheduledAt, tz)}` : t.medDetail.none}</Text>
        <Text variant="sm" color="text-muted">{t.medDetail.lastTaken}: {last ? `${timeOf(Date.parse(last.actualAt!), tz)} · ${dayTitle(Date.parse(last.actualAt!), tz)}` : t.medDetail.none}</Text>
        {note ? <Text variant="sm" color="success" accessibilityLiveRegion="polite">{note}</Text> : null}
      </Card>
      <Button full label={t.medDetail.extraDose} loading={busy && !refilling} onPress={logNow} />
      <Card>
        {s ? row(t.medDetail.schedule, scheduleLabel(s) + (s.kind === 'as_needed' ? '' : ` (${t.dose.qty(s.qtyPerDose)})`)) : null}
        {row(t.medDetail.instructions, m.instructions || t.medDetail.none)}
        {row(t.medDetail.stock, m.stockQty != null ? num(m.stockQty) : t.medDetail.none, low ? t.medDetail.lowStock : undefined)}
        {refilling ? (
          <View style={{ gap: tokens.space[2] }}>
            <TextField label={t.medDetail.refillTitle} value={refillQty} onChangeText={setRefillQty} error={refillError} keyboardType="decimal-pad" autoFocus />
            <Button full label={t.medDetail.refillSave} loading={busy} onPress={saveRefill} />
          </View>
        ) : <Button label={t.medDetail.refill} variant="secondary" onPress={() => setRefilling(true)} />}
      </Card>
      <Button full label={t.medDetail.edit} variant="secondary" onPress={() => router.push({ pathname: '/med/edit/[id]', params: { id } })} />
      <Card>
        {confirmDelete ? <Text variant="sm" color="danger" accessibilityLiveRegion="assertive">{t.medDetail.deleteConfirm}</Text> : null}
        <Button full label={confirmDelete ? t.medDetail.deleteNow : t.medDetail.delete} variant={confirmDelete ? 'danger' : 'ghost'} onPress={async () => {
          if (!confirmDelete) { setConfirmDelete(true); return; }
          setBusy(true);
          try { await data.deleteMedication(id); router.dismissTo('/meds'); } catch { setNote(t.error.generic); setBusy(false); }
        }} />
      </Card>
    </Screen>
  );
}
