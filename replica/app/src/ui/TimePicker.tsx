// Pick a dose time without typing: hour (1-12), minute in 5-minute steps, and ص / م.
// Value is 24-hour "HH:MM". Opens inline under the field; one open at a time is up to the caller.
import { Pressable, View } from 'react-native';
import { Clock, X } from 'lucide-react-native';
import { tokens } from '../theme/tokens';
import { num, wallTimeLabel } from '../i18n/format';
import { t } from '../i18n/ar';
import { Text } from './Text';
import { join, split } from '../features/clock12';

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function Cell({ label, a11y, on, onPress, wide }: { label: string; a11y: string; on: boolean; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable accessibilityRole="radio" aria-checked={on} accessibilityState={{ checked: on }} accessibilityLabel={a11y} onPress={onPress}
      style={({ pressed }) => ({ flexBasis: wide ? '48%' : '15%', flexGrow: 1, minHeight: 44, borderRadius: tokens.radius.sm, alignItems: 'center', justifyContent: 'center',
        backgroundColor: on ? tokens.color.accent : pressed ? tokens.color.sand : tokens.color.surface })}>
      <Text weight={on ? '600' : '400'} color={on ? 'on-accent' : 'text'}>{label}</Text>
    </Pressable>
  );
}

export function TimePicker({ label, value, onChange, open, onToggle, onRemove }:
  { label: string; value: string; onChange: (v: string) => void; open: boolean; onToggle: () => void; onRemove?: () => void }) {
  const { h12, m, pm } = split(value);
  return (
    <View style={{ gap: tokens.space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${wallTimeLabel(value)}`} accessibilityState={{ expanded: open }} onPress={onToggle}
          style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], minHeight: 52, paddingHorizontal: tokens.space[4],
            borderRadius: tokens.radius.md, borderWidth: open ? 2 : 1, borderColor: open ? tokens.color.accent : tokens.color.border, backgroundColor: pressed ? tokens.color.surface : tokens.color['surface-raised'] })}>
          <Clock size={20} color={tokens.color.accent} />
          <Text variant="lg" style={{ flex: 1 }}>{wallTimeLabel(value)}</Text>
          <Text variant="xs" color="text-muted">{label}</Text>
        </Pressable>
        {onRemove ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t.addMed.removeTime} onPress={onRemove}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 }}>
            <X size={20} color={tokens.color['text-muted']} />
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <View style={{ gap: tokens.space[3], padding: tokens.space[3], borderRadius: tokens.radius.md, backgroundColor: tokens.color['surface-raised'], borderWidth: 1, borderColor: tokens.color.border }}>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: tokens.space[2] }}>
            <Cell wide label={t.time.am} a11y={t.time.amLong} on={!pm} onPress={() => onChange(join(h12, m, false))} />
            <Cell wide label={t.time.pm} a11y={t.time.pmLong} on={pm} onPress={() => onChange(join(h12, m, true))} />
          </View>
          <Text variant="xs" color="text-muted">{t.time.hour}</Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] }}>
            {HOURS.map((h) => <Cell key={h} label={num(h)} a11y={t.time.hourA11y(h)} on={h === h12} onPress={() => onChange(join(h, m, pm))} />)}
          </View>
          <Text variant="xs" color="text-muted">{t.time.minute}</Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] }}>
            {MINUTES.map((x) => <Cell key={x} label={num(x).padStart(2, '٠')} a11y={t.time.minuteA11y(x)} on={x === m} onPress={() => onChange(join(h12, x, pm))} />)}
          </View>
          {MINUTES.includes(m) ? null : <Text variant="xs" color="text-muted">{t.time.offGrid(wallTimeLabel(value))}</Text>}
        </View>
      ) : null}
    </View>
  );
}
