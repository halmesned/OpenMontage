// Empty-state drawing: a seven-day pill organiser, Saturday to Friday, a few pills in it.
import { View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { tokens } from '../theme/tokens';

const DAYS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج']; // سبت أحد إثنين ثلاثاء أربعاء خميس جمعة
export function Organizer({ width = 240 }: { width?: number }) {
  const h = width * 0.42;
  return (
    <View aria-hidden style={{ width, height: h }}>
      <Svg width={width} height={h} viewBox="0 0 240 100">
        <Rect x={4} y={18} width={232} height={78} rx={16} fill={tokens.color.sand} />
        {DAYS.map((d, i) => {
          const x = 236 - 12 - i * 32 - 26; // right to left
          return (
            <G key={d}>
              <Rect x={x} y={8} width={26} height={14} rx={5} fill={i === 2 ? tokens.color.accent : tokens.color['accent-soft']} />
              <SvgText x={x + 13} y={18.5} fontSize={9} fontWeight="700" textAnchor="middle" fill={i === 2 ? '#ffffff' : tokens.color.accent}>{d}</SvgText>
              <Rect x={x} y={28} width={26} height={58} rx={8} fill={tokens.color['surface-raised']} />
              {i < 2 ? null : i === 2 ? <><Circle cx={x + 9} cy={70} r={6} fill={tokens.pill.red} /><Circle cx={x + 18} cy={58} r={5} fill={tokens.color.saffron} /></>
                : i % 2 ? <Circle cx={x + 13} cy={70} r={6} fill={tokens.pill.red} /> : <><Circle cx={x + 13} cy={70} r={6} fill={tokens.pill.red} /><Circle cx={x + 13} cy={54} r={5} fill={tokens.color.saffron} /></>}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}
