import { Text as RNText, type TextProps } from 'react-native';
import { tokens, type ColorRole } from '../theme/tokens';
import { family } from '../theme/fonts';

type Variant = keyof typeof tokens.type;

export function Text({ variant = 'base', color = 'text', weight, style, ...rest }: TextProps & { variant?: Variant; color?: ColorRole; weight?: '400' | '500' | '600' | '700' }) {
  const v = tokens.type[variant];
  return (
    <RNText
      {...rest}
      style={[{ fontFamily: family(weight ?? v.weight), fontSize: v.size, lineHeight: v.line, color: tokens.color[color], textAlign: 'auto', writingDirection: 'rtl' }, style]}
    />
  );
}
