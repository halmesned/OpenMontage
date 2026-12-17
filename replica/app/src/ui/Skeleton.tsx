import { View } from 'react-native';
import { tokens } from '../theme/tokens';
export function SkeletonRows({ n = 3 }: { n?: number }) {
  return (
    <View accessibilityLabel="جارٍ التحميل" style={{ gap: tokens.space[3] }}>
      {Array.from({ length: n }, (_, i) => <View key={i} style={{ height: 56, borderRadius: tokens.radius.md, backgroundColor: tokens.color.border, opacity: 0.6 }} />)}
    </View>
  );
}
