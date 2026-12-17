// S01 Home: today's doses, in time order.
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useTimeline } from '../../hooks/useDay';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { SkeletonRows } from '../../ui/Skeleton';
import { PillIcon } from '../../ui/PillIcon';
import { StatusChip } from '../../ui/StatusChip';
import { tokens } from '../../theme/tokens';
import { t } from '../../i18n/ar';
import { dayTitle, hijri, num, timeOf } from '../../i18n/format';
import { MISSED_GRACE_MIN } from '../../domain/schedule';

export default function Home() {
  const { value, loading, error, tz, now } = useTimeline(1);
  const rows = value?.rows ?? [];
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="xl">{t.home.today}</Text>
          <Text variant="sm" color="text-muted">{dayTitle(now, tz)} · {hijri(now, tz)}</Text>
        </View>
        {rows.length ? <Button label={t.home.add} variant="secondary" icon={<Plus size={18} color={tokens.color.accent} />} onPress={() => router.push('/med/new')} /> : null}
      </View>
      {error ? <Text color="danger">{t.error.generic}</Text> : null}
      {loading && !value ? <SkeletonRows /> : rows.length === 0 ? (
        <Card><EmptyState title={t.home.emptyTitle} body={t.home.emptyBody} action={t.home.add} onAction={() => router.push('/med/new')} /></Card>
      ) : (
        <Card style={{ gap: 0, paddingVertical: tokens.space[2] }}>
          {rows.map((r, i) => {
            const med = value!.meds.get(r.medicationId);
            if (!med) return null;
            const due = (r.status === 'pending' || r.status === 'rescheduled') && now >= r.at && now <= r.at + MISSED_GRACE_MIN * 60_000;
            const label = `${timeOf(r.at, tz)}، ${med.name}، ${t.status[due ? 'due' : r.status]}`;
            return (
              <Pressable
                key={r.key}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => r.occurrence && router.push({ pathname: '/dose/[key]', params: { key: r.key } })}
                style={({ pressed }) => ({
                  flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], minHeight: 64, paddingHorizontal: tokens.space[2],
                  borderRadius: tokens.radius.md, backgroundColor: due ? tokens.color['accent-soft'] : pressed ? tokens.color.surface : 'transparent',
                  borderBottomWidth: i < rows.length - 1 && !due ? 1 : 0, borderBottomColor: tokens.color.border,
                })}
              >
                <Text weight="600" style={{ width: 72 }}>{timeOf(r.at, tz)}</Text>
                <PillIcon color={med.color} size={28} badge={r.status === 'taken' ? 'taken' : r.status === 'missed' ? 'missed' : undefined} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={2}>{med.name}{med.strength ? ` ${num(med.strength)} ملغ` : ''}</Text>
                  {r.occurrence ? <Text variant="xs" color="text-muted">{t.dose.qty(r.occurrence.qty)}</Text> : null}
                </View>
                <StatusChip status={due ? 'due' : r.status} />
              </Pressable>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
