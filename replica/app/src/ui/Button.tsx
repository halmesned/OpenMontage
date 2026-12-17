import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';
import type { ReactNode } from 'react';
import { tokens, type ColorRole } from '../theme/tokens';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const look: Record<Variant, { bg: ColorRole | null; bgPressed: ColorRole | null; fg: ColorRole }> = {
  primary: { bg: 'accent', bgPressed: 'accent-hover', fg: 'on-accent' },
  secondary: { bg: 'accent-soft', bgPressed: 'accent-soft', fg: 'accent' },
  ghost: { bg: null, bgPressed: 'accent-soft', fg: 'accent' },
  danger: { bg: 'danger', bgPressed: 'danger', fg: 'on-accent' },
};

export function Button({ label, variant = 'primary', icon, loading, disabled, full, ...rest }: PressableProps & { label: string; variant?: Variant; icon?: ReactNode; loading?: boolean; full?: boolean }) {
  const l = look[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      {...rest}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => ({
        minHeight: tokens.layout['touch-target-min'],
        paddingHorizontal: tokens.space[4],
        borderRadius: tokens.radius.md,
        backgroundColor: (pressed ? l.bgPressed : l.bg) ? tokens.color[(pressed ? l.bgPressed : l.bg) as ColorRole] : 'transparent',
        opacity: off && !loading ? 0.4 : 1,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: tokens.space[2],
        alignSelf: full ? 'stretch' : 'flex-start',
        outlineColor: tokens.color.focus, outlineWidth: focused ? 2 : 0, outlineStyle: 'solid', outlineOffset: 2,
      } as object)}
    >
      {loading ? <ActivityIndicator color={tokens.color[l.fg]} /> : icon ? <View>{icon}</View> : null}
      <Text weight="600" color={l.fg}>{label}</Text>
    </Pressable>
  );
}
