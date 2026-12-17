// The مواظبة mark: a capsule set at an angle inside a rounded tile, one half ivory, one half saffron,
// with an upright tick across the seam where the halves meet. Drawn here, owned by the product.
import { View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { tokens } from '../theme/tokens';

export function BrandMark({ size = 64, tile = true }: { size?: number; tile?: boolean }) {
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        {tile ? <Rect x={0} y={0} width={64} height={64} rx={18} fill={tokens.color.accent} /> : null}
        <G transform="rotate(-38 32 32)">
          {/* ivory half */}
          <Path d="M32 21 H22 a11 11 0 0 0 0 22 H32 Z" fill="#fbf8f4" />
          {/* saffron half */}
          <Path d="M32 21 H42 a11 11 0 0 1 0 22 H32 Z" fill={tokens.color.saffron} />
        </G>
        {/* an upright tick across the seam: the dose is taken */}
        <Path d="M26.6 32.4 L30.4 36.2 L37.6 28.2" stroke={tokens.color.accent} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}
