import { TextInput, View, type TextInputProps } from 'react-native';
import { useState } from 'react';
import { tokens } from '../theme/tokens';
import { family } from '../theme/fonts';
import { Text } from './Text';

export function TextField({ label, hint, error, ...rest }: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: tokens.space[1] }}>
      <Text variant="sm" weight="600">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={tokens.color['text-muted']}
        {...rest}
        onFocus={(e) => { setFocused(true); rest.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); rest.onBlur?.(e); }}
        style={[{
          minHeight: tokens.layout['touch-target-min'], borderWidth: focused ? 2 : 1, borderRadius: tokens.radius.md,
          borderColor: error ? tokens.color.danger : focused ? tokens.color.focus : tokens.color['border-input'],
          paddingHorizontal: tokens.space[3], fontFamily: family('400'), fontSize: tokens.type.base.size,
          color: tokens.color.text, backgroundColor: tokens.color.bg, textAlign: 'right', writingDirection: 'rtl',
          outlineStyle: 'none',
        } as object, rest.style]}
      />
      {error ? <Text variant="xs" color="danger" accessibilityLiveRegion="polite">{error}</Text> : hint ? <Text variant="xs" color="text-muted">{hint}</Text> : null}
    </View>
  );
}
