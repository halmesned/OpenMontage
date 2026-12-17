// S01 Today: greeting, the day at a glance (done / total, next dose), doses grouped by part of the day.
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Clock, Plus, Undo2, X } from 'lucide-react-native';
import { useData } from '../../data/DataContext';
import { useTimeline } from '../../hooks/useDay';
import { Screen, Card, elevation } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { EmptyState } from '../../ui/EmptyState';
import { SkeletonRows } from '../../ui/Skeleton';
import { PillArt } from '../../ui/PillArt';
import { ProgressRing } from '../../ui/ProgressRing';
import { tokens, type ColorRole } from '../../theme/tokens';
import { t } from '../../i18n/ar';
import { dayTitle, hijri, num, timeOf } from '../../i18n/format';
import { MISSED_GRACE_MIN, type TimelineRow } from '../../domain/schedule';
import { partsInZone } from '../../domain/time';
import { DAY_PARTS, dayPart, untilLabel } from '../../features/dayParts';

const STATUS_ICON: Record<string, { Icon: typeof Check; bg: ColorRole; fg: ColorRole }> = {
  taken: { Icon: Check, bg: 'success-soft', fg: 'success' },
  missed: { Icon: X, bg: 'danger-soft', fg: 'danger' },
  skipped: { Icon: Undo2, bg: 'sand', fg: 'text-muted' },
  rescheduled: { Icon: Clock, bg: 'saffron-soft', fg: 'warning' },
  pending: { Icon: Clock, bg: 'surface', fg: 'text-muted' },
};

export default function Today() {
  const { session } = useData();
  const insets = useSafeAreaInsets();
  const { value, loading, error, tz, now } = useTimeline(1);
  const rows = value?.rows ?? [];
  const isDue = (r: TimelineRow) => (r.status === 'pending' || r.status === 'rescheduled') && now >= r.at && now <= r.at + MISSED_GRACE_MIN * 60_000;
  const scheduled = rows.filter((r) => r.occurrence);
  const done = scheduled.filter((r) => r.status === 'taken' || r.status === 'skipped').length;
  const next = rows.find((r) => r.occurrence && (r.status === 'pending' || r.status === 'rescheduled') && r.at + MISSED_GRACE_MIN * 60_000 >= now);
  const nextMed = next ? value?.meds.get(next.medicationId) : undefined;
  const first = (session?.displayName ?? '').trim().split(/\s+/)[0] ?? '';
  const hello = partsInZone(now, tz).h < 12 ? t.home.morningHello(first) : t.home.eveningHello(first);
  const pct = scheduled.length ? Math.round((done / scheduled.length) * 100) : null;

  return (
    <View style={{ flex: 1, backgroundColor: tokens.color.bg }}>
      <Screen>
        <View style={{ gap: 2, paddingTop: insets.top + tokens.space[2] }}>
          <Text variant="xl" accessibilityRole="header">{hello}</Text>
          <Text variant="sm" color="text-muted">{dayTitle(now, tz)} · {hijri(now, tz)}</Text>
        </View>

        {error ? <Text color="danger">{t.error.generic}</Text> : null}
        {loading && !value ? <SkeletonRows /> : rows.length === 0 ? (
          <Card><EmptyState title={t.home.emptyTitle} body={t.home.emptyBody} action={t.home.add} onAction={() => router.push('/med/new')} /></Card>
        ) : (
          <>
            {scheduled.length ? (
              <View accessible accessibilityLabel={`${t.home.progressLabel}: ${t.home.progress(done, scheduled.length)}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[4], padding: tokens.space[5], borderRadius: tokens.radius.xl, backgroundColor: tokens.color['accent-deep'] }}>
                <ProgressRing pct={pct} size={84} stroke={9} label={t.home.progress(done, scheduled.length)} track="accent" fill="saffron" textColor="on-accent" />
                <View style={{ flex: 1, gap: tokens.space[1] }}>
                  <Text variant="sm" color="on-accent-muted">{t.home.progressLabel}</Text>
                  {next && nextMed ? (
                    <>
                      <Text variant="lg" color="on-accent" numberOfLines={2}>{nextMed.name}</Text>
                      <Text variant="sm" color="on-accent-muted">{t.home.next} {timeOf(next.at, tz)} · {untilLabel(next.at, now, num)}</Text>
                    </>
                  ) : <Text variant="lg" color="on-accent">{done === scheduled.length ? t.home.allDone : t.home.nothingLeft}</Text>}
                </View>
              </View>
            ) : null}

            {DAY_PARTS.map((part) => {
              const list = rows.filter((r) => dayPart(r.at, tz) === part);
              if (!list.length) return null;
              return (
                <View key={part} style={{ gap: tokens.space[2] }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
                    <Text variant="sm" weight="600" color="text-muted" accessibilityRole="header">{t.home.parts[part]}</Text>
                    <View style={{ flex: 1, height: 1, backgroundColor: tokens.color.border }} />
                  </View>
                  {list.map((r) => {
                    const med = value!.meds.get(r.medicationId);
                    if (!med) return null;
                    const due = isDue(r);
                    const st = STATUS_ICON[r.status] ?? STATUS_ICON.pending;
                    const label = `${timeOf(r.at, tz)}، ${med.name}، ${t.status[due ? 'due' : r.status]}`;
                    const faded = r.status === 'taken' || r.status === 'skipped';
                    return (
                      <Pressable key={r.key} accessibilityRole="button" accessibilityLabel={label}
                        onPress={() => r.occurrence && router.push({ pathname: '/dose/[key]', params: { key: r.key } })}
                        style={({ pressed }) => ({
                          flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], minHeight: 72, paddingVertical: tokens.space[3], paddingHorizontal: tokens.space[4],
                          borderRadius: tokens.radius.lg, backgroundColor: due ? tokens.color['saffron-soft'] : tokens.color['surface-raised'],
                          borderStartWidth: due ? 4 : 0, borderStartColor: tokens.color.saffron, opacity: pressed ? 0.85 : 1, ...elevation,
                        })}>
                        <PillArt color={med.color} form={med.form} size={40} badge={r.status === 'taken' ? 'taken' : r.status === 'missed' ? 'missed' : undefined} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text weight="600" numberOfLines={2} color={faded ? 'text-muted' : 'text'}>{med.name}{med.strength ? ` ${num(med.strength)} ملغ` : ''}</Text>
                          <Text variant="xs" color="text-muted">{timeOf(r.at, tz)}{r.occurrence ? ` · ${t.dose.qty(r.occurrence.qty)}` : ''}</Text>
                        </View>
                        {due ? (
                          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: tokens.radius.pill, backgroundColor: tokens.color.saffron }}>
                            <Text variant="xs" weight="600" color="on-saffron">{t.home.dueNow}</Text>
                          </View>
                        ) : (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.color[st.bg] }}>
                              <st.Icon size={15} color={tokens.color[st.fg]} strokeWidth={2.5} />
                            </View>
                            <Text variant="xs" color={st.fg}>{t.status[r.status]}</Text>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
            <View style={{ height: 72 }} />
          </>
        )}
      </Screen>
      {rows.length ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t.home.add} onPress={() => router.push('/med/new')}
          style={({ pressed }) => ({ position: 'absolute', bottom: tokens.space[5], end: tokens.space[5], width: 60, height: 60, borderRadius: 30,
            alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? tokens.color['accent-hover'] : tokens.color.accent,
            boxShadow: '0 8px 20px rgba(78,16,32,0.35)' })}>
          <Plus size={28} color={tokens.color['on-accent']} strokeWidth={2.5} />
        </Pressable>
      ) : null}
    </View>
  );
}
