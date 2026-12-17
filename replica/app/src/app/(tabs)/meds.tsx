// S05 Medications list.
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft, Plus } from 'lucide-react-native';
import { useData, useQuery } from '../../data/DataContext';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { SkeletonRows } from '../../ui/Skeleton';
import { PillArt } from '../../ui/PillArt';
import { tokens } from '../../theme/tokens';
import { t } from '../../i18n/ar';
import { num } from '../../i18n/format';
import { scheduleLabel } from '../../features/scheduleLabel';

export default function Meds() {
  const { data, session } = useData();
  const pid = session?.profile.id ?? '';
  const { value, loading } = useQuery(async () => {
    const [meds, schedules] = await Promise.all([data.listMedications(pid), data.listSchedules(pid)]);
    return meds.map((m) => ({ m, s: schedules.find((s) => s.medicationId === m.id) }));
  }, [pid]);
  return (
    <Screen>
      {loading && !value ? <SkeletonRows /> : !value?.length ? (
        <Card><EmptyState title={t.meds.emptyTitle} body={t.meds.emptyBody} action={t.meds.add} onAction={() => router.push('/med/new')} /></Card>
      ) : (
        <>
          <Button label={t.meds.add} icon={<Plus size={18} color={tokens.color['on-accent']} />} onPress={() => router.push('/med/new')} />
          <Card style={{ gap: 0, paddingVertical: tokens.space[1] }}>
            {value.map(({ m, s }, i) => (
              <Pressable key={m.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/med/[id]', params: { id: m.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], minHeight: 64, borderBottomWidth: i < value.length - 1 ? 1 : 0, borderBottomColor: tokens.color.border }}>
                <PillArt color={m.color} form={m.form} size={40} />
                <View style={{ flex: 1 }}>
                  <Text weight="600" numberOfLines={2}>{m.name}{m.strength ? ` ${num(m.strength)} ملغ` : ''}</Text>
                  <Text variant="xs" color="text-muted">
                    {s ? scheduleLabel(s) : ''}{m.stockQty != null ? ` · ${t.meds.stock(num(m.stockQty))}` : ''}
                  </Text>
                </View>
                {/* ChevronLeft points "forward" in RTL */}
                <ChevronLeft size={20} color={tokens.color['text-muted']} />
              </Pressable>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
