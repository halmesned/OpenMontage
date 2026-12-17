// S02 Dose card (+ S03 reschedule, quick options). Opened from Home or a reminder.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AlarmClock, Check } from 'lucide-react-native';
import { useData } from '../../data/DataContext';
import { useTimeline } from '../../hooks/useDay';
import { uuid } from '../../data/uuid';
import type { DoseStatus } from '../../domain/types';
import { Text } from '../../ui/Text';
import { PillArt } from '../../ui/PillArt';
import { StatusChip } from '../../ui/StatusChip';
import { Button } from '../../ui/Button';
import { tokens } from '../../theme/tokens';
import { t } from '../../i18n/ar';
import { num, timeOf } from '../../i18n/format';

export default function DoseCard() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { data, session } = useData();
  const { value, tz, now } = useTimeline(3, -1);
  const [picking, setPicking] = useState(false);
  const row = value?.rows.find((r) => r.key === key);
  const med = row ? value!.meds.get(row.medicationId) : undefined;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  async function log(status: DoseStatus, rescheduleMin?: number) {
    if (!row?.occurrence || !session) return;
    const nowIso = new Date().toISOString();
    await data.upsertDoseEvent({
      id: row.event?.id ?? uuid(), medicationId: row.medicationId, scheduleId: row.occurrence.scheduleId, profileId: session.profile.id,
      scheduledAt: new Date(row.occurrence.scheduledAt).toISOString(), status,
      actualAt: status === 'taken' ? nowIso : null,
      rescheduledTo: rescheduleMin ? new Date(Date.now() + rescheduleMin * 60_000).toISOString() : null,
      qty: row.occurrence.qty, updatedAt: nowIso,
    });
    close();
  }

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundColor: tokens.color.overlay, opacity: 0.4 }} />
      <Pressable accessibilityRole="button" accessibilityLabel={t.dose.close} style={{ flex: 1 }} onPress={close} />
      <View accessibilityViewIsModal style={{ backgroundColor: tokens.color['surface-raised'], borderTopLeftRadius: tokens.radius.lg, borderTopRightRadius: tokens.radius.lg, padding: tokens.space[5], gap: tokens.space[3], alignItems: 'center', width: '100%', maxWidth: tokens.layout['content-max-width'], alignSelf: 'center' }}>
        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: tokens.color.border }} />
        {!row || !med ? <Text color="text-muted">{t.error.generic}</Text> : (
          <>
            <PillArt color={med.color} form={med.form} size={64} />
            <Text variant="lg" style={{ textAlign: 'center' }}>{med.name}{med.strength ? ` ${num(med.strength)} ملغ` : ''}</Text>
            <Text color="text-muted">{t.dose.scheduledFor(timeOf(row.at, tz), t.dose.today)} · {t.dose.qty(row.occurrence?.qty ?? 1)}</Text>
            {med.instructions ? <Text variant="sm" color="text-muted">{med.instructions}</Text> : null}
            {row.status === 'taken' || row.status === 'skipped' ? (
              <View style={{ alignItems: 'center', gap: tokens.space[3] }}>
                <StatusChip status={row.status} />
                {row.status === 'taken' && row.event?.actualAt ? <Text variant="sm" color="text-muted">{t.dose.takenAt(timeOf(Date.parse(row.event.actualAt), tz))}</Text> : null}
                <Button label={t.dose.undo} variant="ghost" onPress={() => log('pending')} />
              </View>
            ) : picking ? (
              <View style={{ flexDirection: 'row', gap: tokens.space[2], flexWrap: 'wrap', justifyContent: 'center' }}>
                {[10, 30, 60].map((m) => <Button key={m} variant="secondary" label={t.dose.later(m)} onPress={() => log('rescheduled', m)} />)}
              </View>
            ) : (
              <View style={{ alignSelf: 'stretch', gap: tokens.space[2], marginTop: tokens.space[2] }}>
                <Button full label={t.dose.take} accessibilityLabel={t.dose.a11yTake(med.name, timeOf(row.at, tz))} icon={<Check size={20} color={tokens.color['on-accent']} />} onPress={() => log('taken')} />
                <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
                  <View style={{ flex: 1 }}><Button full label={t.dose.reschedule} variant="secondary" icon={<AlarmClock size={18} color={tokens.color.accent} />} onPress={() => setPicking(true)} /></View>
                  <View style={{ flex: 1 }}><Button full label={t.dose.skip} variant="ghost" onPress={() => log('skipped')} /></View>
                </View>
              </View>
            )}
            {row.status === 'missed' ? <StatusChip status="missed" /> : null}
          </>
        )}
        <View style={{ alignSelf: 'center' }}><Button label={t.dose.close} variant="ghost" onPress={close} /></View>
      </View>
    </View>
  );
}
