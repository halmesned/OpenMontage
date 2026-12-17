// S12 Adherence report, as its own tab: period (7 / 30 days) and medication filters. PDF export comes later.
import { useState } from 'react';
import { View } from 'react-native';
import { Chip } from '../../ui/Chip';
import { useTimeline } from '../../hooks/useDay';
import { adherence } from '../../domain/schedule';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { PillIcon } from '../../ui/PillIcon';
import { SkeletonRows } from '../../ui/Skeleton';
import { tokens } from '../../theme/tokens';
import { t } from '../../i18n/ar';
import { dayTitle, hijri, num, timeOf } from '../../i18n/format';
import { localDate } from '../../domain/time';

export default function Report() {
  const [period, setPeriod] = useState<7 | 30>(7);
  const [medId, setMedId] = useState<string | null>(null);
  const { value, loading, tz, now } = useTimeline(period, 1 - period);
  if (loading && !value) return <Screen><SkeletonRows /></Screen>;
  const rows = (value?.rows ?? []).filter((r) => r.at <= now && (!medId || r.medicationId === medId));
  const medList = [...(value?.meds.values() ?? [])];
  const a = adherence(rows);
  const days = new Map<string, typeof rows>();
  for (const r of rows) { const d = localDate(r.at, tz); days.set(d, [...(days.get(d) ?? []), r]); }
  const ordered = [...days.entries()].sort((x, y) => (x[0] < y[0] ? 1 : -1));
  const pct = a.pct ?? 0;
  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] }}>
        {([7, 30] as const).map((p) => <Chip key={p} label={t.report.period(p)} on={period === p} onPress={() => setPeriod(p)} />)}
      </View>
      {medList.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] }}>
          <Chip label={t.report.allMeds} on={!medId} onPress={() => setMedId(null)} />
          {medList.map((m) => <Chip key={m.id} label={m.name} on={medId === m.id} onPress={() => setMedId(m.id)} />)}
        </View>
      ) : null}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[4] }}>
        <View accessibilityRole="progressbar" accessibilityLabel={t.report.adherence} accessibilityValue={{ min: 0, max: 100, now: pct }}
          style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 8, borderColor: a.pct == null ? tokens.color.border : tokens.color.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="lg">{a.pct == null ? '—' : `${num(pct)}٪`}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="lg">{t.report.adherence}</Text>
          <Text variant="sm" color="text-muted">{t.report.period(period)}</Text>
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

