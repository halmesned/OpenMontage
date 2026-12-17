// Privacy policy and terms, rendered from src/legal/content.ts (generated from replica/legal/*.md).
import { Fragment } from 'react';
import { View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Screen, Card } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { legal } from '../../legal/content';
import { tokens } from '../../theme/tokens';
import { t } from '../../i18n/ar';

/** **bold** spans inside a line. */
function Rich({ x }: { x: string }) {
  const parts = x.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return <>{parts.map((p, i) => (p.startsWith('**') ? <Text key={i} weight="600">{p.slice(2, -2)}</Text> : <Fragment key={i}>{p}</Fragment>))}</>;
}

export default function LegalDoc() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const blocks = doc === 'terms' ? legal.terms : doc === 'privacy' ? legal.privacy : null;
  if (!blocks) return <Screen><Text color="text-muted">{t.error.generic}</Text></Screen>;
  const title = blocks.find((b) => b.t === 'title')?.x ?? '';
  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <Card style={{ gap: tokens.space[2] }}>
        {blocks.map((b, i) => {
          if (b.t === 'title') return <Text key={i} variant="xl" accessibilityRole="header">{b.x}</Text>;
          if (b.t === 'h') return <Text key={i} variant="lg" accessibilityRole="header" style={{ marginTop: tokens.space[3] }}>{b.x}</Text>;
          if (b.t === 'li' || b.t === 'sub') return (
            <View key={i} style={{ flexDirection: 'row', gap: tokens.space[2], paddingStart: b.t === 'sub' ? tokens.space[5] : 0 }}>
              <Text color="text-muted">•</Text><Text style={{ flex: 1 }}><Rich x={b.x} /></Text>
            </View>
          );
          return <Text key={i}><Rich x={b.x} /></Text>;
        })}
      </Card>
    </Screen>
  );
}
