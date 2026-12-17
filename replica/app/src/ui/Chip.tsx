import { Pressable } from 'react-native';
import { tokens } from '../theme/tokens';
import { Text } from './Text';

/** Single-choice pill used for filters and option groups. 44pt tall (touch target). */
export function Chip({ label, on, onPress, a11yLabel }: { label: string; on: boolean; onPress: () => void; a11yLabel?: string }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={a11yLabel ?? label} onPress={onPress}
      style={{ minHeight: 44, minWidth: 44, paddingHorizontal: tokens.space[3], borderRadius: tokens.radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? tokens.color.accent : tokens.color.border, backgroundColor: on ? tokens.color['accent-soft'] : tokens.color['surface-raised'] }}>
      <Text variant="sm" weight={on ? '600' : '400'} color={on ? 'accent' : 'text'}>{label}</Text>
    </Pressable>
  );
}
