import { View } from 'react-native';
import { Pill } from 'lucide-react-native';
import { tokens } from '../theme/tokens';
import { Text } from './Text';
import { Button } from './Button';

export function EmptyState({ title, body, action, onAction }: { title: string; body: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: tokens.space[3], paddingVertical: tokens.space[7] }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: tokens.color['accent-soft'], alignItems: 'center', justifyContent: 'center' }}>
        <Pill size={32} color={tokens.color.accent} />
      </View>
      <Text variant="lg" style={{ textAlign: 'center' }}>{title}</Text>
      <Text color="text-muted" style={{ textAlign: 'center' }}>{body}</Text>
      {action && onAction ? <Button label={action} onPress={onAction} /> : null}
    </View>
  );
}
