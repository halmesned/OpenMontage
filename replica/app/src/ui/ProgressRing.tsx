// Adherence ring: a real arc for the share, not a full circle. Starts at the top and runs clockwise,
// so it fills the right side first, the side Arabic reading starts from.
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { tokens, type ColorRole } from '../theme/tokens';
import { Text } from './Text';

export function ProgressRing({ pct, size = 96, stroke = 10, label, track = 'sand', fill = 'accent', textColor = 'text' }:
  { pct: number | null; size?: number; stroke?: number; label: string; track?: ColorRole; fill?: ColorRole; textColor?: ColorRole }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={tokens.color[track]} strokeWidth={stroke} fill="none" />
        {v > 0 ? (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={tokens.color[fill]} strokeWidth={stroke} fill="none" strokeLinecap="round"
            strokeDasharray={`${(c * v) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        ) : null}
      </Svg>
      <Text variant="lg" color={textColor}>{label}</Text>
    </View>
  );
}
