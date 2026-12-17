// S06 Medication detail (partial: name, schedule, instructions, stock, last taken). Refill / Add dose / Edit come later.
import { View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useData, useQuery } from '../../data/DataContext';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { PillIcon } from '../../ui/PillIcon';
import { Button } from '../../ui/Button';
import { tokens } from '../../theme/tokens';
import { t } from '../../i18n/ar';
import { deviceTimeZone, num, timeOf, wallTimeLabel } from '../../i18n/format';

export default function MedDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, session } = useData();
  const pid = session?.profile.id ?? '';
  const { value } = useQuery(async () => {
    const [m, schedules, events] = await Promise.all([data.getMedication(id), data.listSchedules(pid), data.listDoseEvents(pid, new Date(Date.now() - 30 * 864e5).toISOString(), new Date(Date.now() + 864e5).toISOString())]);
    const last = events.filter((e) => e.medicationId === id && e.status === 'taken' && e.actualAt).sort((a, b) => Date.parse(b.actualAt!) - Date.parse(a.actualAt!))[0];
    return { m, s: schedules.find((x) => x.medicationId === id), last };
  }, [id, pid]);
  const tz = deviceTimeZone();
  if (!value?.m) return <Screen><Text color="text-muted">{t.error.generic}</Text></Screen>;
  const { m, s, last } = value;
  const row = (label: string, v: string) => (
    <View style={{ gap: 2, borderBottomWidth: 1, borderBottomColor: tokens.color.border, paddingBottom: tokens.space[3] }}>
      <Text variant="xs" color="text-muted">{label}</Text><Text>{v}</Text>
    </View>
  );
  return (
    <Screen>
      <Stack.Screen options={{ title: m.name }} />
      <Card style={{ alignItems: 'center' }}>
        <PillIcon color={m.color} size={64} />
        <Text variant="lg">{m.name}{m.strength ? ` ${num(m.strength)} ملغ` : ''}</Text>
        <Text variant="sm" color="text-muted">{t.medDetail.lastTaken}: {last ? timeOf(Date.parse(last.actualAt!), tz) : '—'}</Text>
      </Card>
      <Card>
        {s ? row(t.medDetail.schedule, t.meds.every(s.times.map(wallTimeLabel).join('، ')) + ` (${t.dose.qty(s.qtyPerDose)})`) : null}
        {row(t.medDetail.instructions, m.instructions || '—')}
        {row(t.medDetail.stock, m.stockQty != null ? num(m.stockQty) : '—')}
      </Card>
      <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
        <Button label={t.medDetail.refill} variant="secondary" onPress={() => router.push('/soon')} />
        <Button label={t.medDetail.extraDose} variant="secondary" onPress={() => router.push('/soon')} />
        <Button label={t.medDetail.edit} variant="ghost" onPress={() => router.push('/soon')} />
      </View>
    </Screen>
  );
}
