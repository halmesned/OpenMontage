import { ScrollView, View, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { tokens } from '../theme/tokens';

export function Screen({ children, scroll = true, style }: { children: ReactNode; scroll?: boolean; style?: ViewStyle }) {
  const inner = <View style={[{ width: '100%', maxWidth: tokens.layout['content-max-width'], alignSelf: 'center', padding: tokens.layout.gutter, gap: tokens.space[4] }, style]}>{children}</View>;
  return scroll
    // focusable: keyboard users can scroll long text-only pages (axe scrollable-region-focusable, bug B06)
    ? <ScrollView focusable style={{ flex: 1, backgroundColor: tokens.color.surface }} contentContainerStyle={{ flexGrow: 1 }}>{inner}</ScrollView>
    : <View style={{ flex: 1, backgroundColor: tokens.color.surface }}>{inner}</View>;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ backgroundColor: tokens.color['surface-raised'], borderRadius: tokens.radius.lg, borderWidth: 1, borderColor: tokens.color.border, padding: tokens.space[4], gap: tokens.space[3] }, style]}>{children}</View>;
}
