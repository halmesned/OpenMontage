import { View } from 'react-native';
import { Organizer } from './Organizer';
import { tokens } from '../theme/tokens';
import { Text } from './Text';
import { Button } from './Button';

export function EmptyState({ title, body, action, onAction }: { title: string; body: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: tokens.space[3], paddingVertical: tokens.space[5] }}>
      <Organizer width={220} />
      <Text variant="lg" style={{ textAlign: 'center' }}>{title}</Text>
      <Text color="text-muted" style={{ textAlign: 'center' }}>{body}</Text>
      {action && onAction ? <Button label={action} onPress={onAction} /> : null}
    </View>
  );
}
