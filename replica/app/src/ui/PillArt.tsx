// Medication pictures drawn per form (tablet, capsule, liquid, drops, injection, inhaler), in the user's colour.
// Decorative: the name next to it carries the meaning, so screen readers skip it.
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Check, X } from 'lucide-react-native';
import { tokens, type PillColor } from '../theme/tokens';
import type { MedForm } from '../domain/types';
import { shade } from './color';

export function PillArt({ color, form = 'pill', size = 40, badge }: { color: PillColor; form?: MedForm; size?: number; badge?: 'taken' | 'missed' }) {
  const c = tokens.pill[color];
  const dark = shade(c, -0.28);
  const light = shade(c, 0.45);
  const line = color === 'white' ? '#cfc4b8' : dark;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        {form === 'capsule' ? (
          <G transform="rotate(-35 24 24)">
            <Path d="M24 14 H15 a10 10 0 0 0 0 20 H24 Z" fill={c} stroke={line} strokeWidth={1.2} />
            <Path d="M24 14 H33 a10 10 0 0 1 0 20 H24 Z" fill={light} stroke={line} strokeWidth={1.2} />
            <Rect x={12} y={17} width={9} height={3} rx={1.5} fill="#ffffff" opacity={0.55} />
          </G>
        ) : form === 'liquid' ? (
          <G>
            <Rect x={18} y={5} width={12} height={7} rx={2} fill={dark} />
            <Path d="M15 15 q0 -3 3 -3 h12 q3 0 3 3 v24 q0 4 -4 4 h-10 q-4 0 -4 -4 Z" fill={light} stroke={line} strokeWidth={1.2} />
            <Path d="M15 25 h18 v14 q0 4 -4 4 h-10 q-4 0 -4 -4 Z" fill={c} />
            <Rect x={18} y={17} width={3} height={18} rx={1.5} fill="#ffffff" opacity={0.5} />
          </G>
        ) : form === 'drops' ? (
          <G>
            <Path d="M24 6 C24 6 12 20 12 29 a12 12 0 0 0 24 0 C36 20 24 6 24 6 Z" fill={c} stroke={line} strokeWidth={1.2} />
            <Ellipse cx={19} cy={28} rx={2.5} ry={5} fill="#ffffff" opacity={0.5} />
          </G>
        ) : form === 'injection' ? (
          <G transform="rotate(-45 24 24)">
            <Rect x={8} y={19} width={24} height={10} rx={2} fill={light} stroke={line} strokeWidth={1.2} />
            <Rect x={8} y={19} width={14} height={10} rx={2} fill={c} />
            <Rect x={32} y={22} width={5} height={4} fill={dark} />
            <Rect x={37} y={23.3} width={8} height={1.4} fill={dark} />
            <Rect x={3} y={17} width={5} height={14} rx={1} fill={dark} />
          </G>
        ) : form === 'inhaler' ? (
          <G>
            <Rect x={14} y={4} width={14} height={26} rx={4} fill={light} stroke={line} strokeWidth={1.2} />
            <Path d="M12 28 h22 q4 0 4 4 v8 q0 4 -4 4 h-18 q-4 0 -4 -4 Z" fill={c} stroke={line} strokeWidth={1.2} />
            <Rect x={30} y={33} width={8} height={7} rx={2} fill={dark} />
          </G>
        ) : (
          <G>
            <Circle cx={24} cy={25.5} r={17} fill={dark} />
            <Circle cx={24} cy={24} r={17} fill={c} stroke={line} strokeWidth={1.2} />
            <Path d="M11 24 h26" stroke={line} strokeWidth={1.6} strokeLinecap="round" opacity={0.55} />
            <Ellipse cx={18} cy={16} rx={6} ry={3} fill="#ffffff" opacity={0.45} />
          </G>
        )}
      </Svg>
      {badge ? (
        <View style={{ position: 'absolute', bottom: -2, end: -2, width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: tokens.color['surface-raised'], alignItems: 'center', justifyContent: 'center', backgroundColor: badge === 'taken' ? tokens.color.success : tokens.color.danger }}>
          {badge === 'taken' ? <Check size={10} color={tokens.color['on-accent']} strokeWidth={3.5} /> : <X size={10} color={tokens.color['on-accent']} strokeWidth={3.5} />}
        </View>
      ) : null}
    </View>
  );
}
