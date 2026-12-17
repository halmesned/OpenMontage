import { View } from 'react-native';
import { Check, Clock, X, Undo2 } from 'lucide-react-native';
import { tokens, type ColorRole } from '../theme/tokens';
import type { DoseStatus } from '../domain/types';
import { t } from '../i18n/ar';
import { Text } from './Text';

// Colour is never the only signal: every status has its own icon and word.
const map: Record<DoseStatus | 'due', { bg: ColorRole; fg: ColorRole; Icon: typeof Check; label: string }> = {
  taken: { bg: 'success-soft', fg: 'success', Icon: Check, label: t.status.taken },
  missed: { bg: 'danger-soft', fg: 'danger', Icon: X, label: t.status.missed },
  skipped: { bg: 'surface', fg: 'text-muted', Icon: Undo2, label: t.status.skipped },
  pending: { bg: 'surface', fg: 'text-muted', Icon: Clock, label: t.status.pending },
  rescheduled: { bg: 'warning-soft', fg: 'warning', Icon: Clock, label: t.status.rescheduled },
  due: { bg: 'accent-soft', fg: 'accent', Icon: Clock, label: t.status.due },
};

export function StatusChip({ status }: { status: DoseStatus | 'due' }) {
  const m = map[status];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: tokens.space[1], paddingHorizontal: 10, borderRadius: tokens.radius.pill, backgroundColor: tokens.color[m.bg] }}>
      <m.Icon size={14} color={tokens.color[m.fg]} />
      <Text variant="xs" color={m.fg}>{m.label}</Text>
    </View>
  );
}
