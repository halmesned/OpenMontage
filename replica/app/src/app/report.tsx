// S12 Adherence report (vertical slice: last 7 days, all meds, % + by day). Filters and PDF come later.
import { View } from 'react-native';
import { useTimeline } from '../hooks/useDay';
import { adherence } from '../domain/schedule';
import { Screen, Card } from '../ui/Screen';
import { Text } from '../ui/Text';
import { PillIcon } from '../ui/PillIcon';
import { SkeletonRows } from '../ui/Skeleton';
import { tokens } from '../theme/tokens';
import { t } from '../i18n/ar';
import { dayTitle, hijri, num, timeOf } from '../i18n/format';
import { localDate } from '../domain/time';

export default function Report() {
  const { value, loading, tz, now } = useTimeline(7, -6);
  if (loading && !value) return <Screen><SkeletonRows /></Screen>;
  const rows = (value?.rows ?? []).filter((r) => r.at <= now);
  const a = adherence(rows);
  const days = new Map<string, typeof rows>();
  for (const r of rows) { const d = localDate(r.at, tz); days.set(d, [...(days.get(d) ?? []), r]); }
  const ordered = [...days.entries()].sort((x, y) => (x[0] < y[0] ? 1 : -1));
  const pct = a.pct ?? 0;
  return (
    <Screen>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[4] }}>
        <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}
          style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 8, borderColor: a.pct == null ? tokens.color.border : tokens.color.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="lg">{a.pct == null ? '—' : `${num(pct)}٪`}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="lg">{t.report.adherence}</Text>
          <Text variant="sm" color="text-muted">{t.report.thisWeek}</Text>
          <Text variant="sm" color="text-muted">{a.pct == null ? t.report.none : t.report.counts(a.taken, a.missed, a.skipped)}</Text>
        </View>
      </Card>
      {ordered.map(([d, rs]) => {
        const missed = rs.filter((r) => r.status === 'missed');
        const taken = rs.filter((r) => r.status === 'taken');
        return (
          <Card key={d}>
            <Text weight="600">{dayTitle(rs[0].at, tz)} <Text variant="xs" color="text-muted">{hijri(rs[0].at, tz)}</Text></Text>
            {[{ label: t.report.missedGroup(missed.length), list: missed, badge: 'missed' as const }, { label: t.report.takenGroup(taken.length), list: taken, badge: 'taken' as const }].map((g) => (
              <View key={g.badge} style={{ gap: tokens.space[2] }}>
                <Text variant="sm" color={g.list.length ? 'text' : 'text-muted'}>{g.label}</Text>
                {g.list.map((r) => {
                  const m = value!.meds.get(r.medicationId);
                  return m ? (
                    <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
                      <PillIcon color={m.color} size={20} badge={g.badge} /><Text variant="sm">{m.name}، {timeOf(r.at, tz)}</Text>
                    </View>
                  ) : null;
                })}
              </View>
            ))}
          </Card>
        );
      })}
    </Screen>
  );
}
