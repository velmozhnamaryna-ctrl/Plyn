import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radii, spacing } from '@/theme';

interface CardProps {
  children: ReactNode;
  /** Makes the whole card pressable. Provide `accessibilityLabel` then. */
  onPress?: () => void;
  accessibilityLabel?: string;
  tone?: 'surface' | 'secondary' | 'accent';
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

const toneColor = {
  surface: colors.surface,
  secondary: colors.secondary,
  accent: colors.accent,
} as const;

export function Card({
  children,
  onPress,
  accessibilityLabel,
  tone = 'surface',
  padded = true,
  style,
}: CardProps) {
  const base = [
    styles.card,
    { backgroundColor: toneColor[tone], borderColor: tone === 'surface' ? colors.border : toneColor[tone] },
    padded && styles.padded,
    style,
  ];

  if (!onPress) {
    return <View style={base}>{children}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [base, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  padded: {
    padding: spacing.lg,
  },
  pressed: {
    opacity: 0.85,
  },
});
