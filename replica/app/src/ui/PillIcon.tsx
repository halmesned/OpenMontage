import { View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import { tokens, type PillColor } from '../theme/tokens';

export function PillIcon({ color, size = 32, badge }: { color: PillColor; size?: number; badge?: 'taken' | 'missed' }) {
  return (
    <View accessible={false} importantForAccessibility="no" style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tokens.pill[color], borderWidth: 1, borderColor: tokens.color.border, borderBottomWidth: 3 }} />
      {badge ? (
        <View style={{ position: 'absolute', top: -2, end: -2, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: badge === 'taken' ? tokens.color.success : tokens.color.danger }}>
          {badge === 'taken' ? <Check size={11} color={tokens.color['on-accent']} strokeWidth={3} /> : <X size={11} color={tokens.color['on-accent']} strokeWidth={3} />}
        </View>
      ) : null}
    </View>
  );
}
