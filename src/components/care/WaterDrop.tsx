import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Path, Rect } from 'react-native-svg';

import { LOGO_DROP_PATH } from '@/components/brand/Logo';
import { AppText } from '@/components/ui';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { colors } from '@/theme';

/** Drop bounds inside the 64×64 logo viewBox. */
const TOP = 5;
const BOTTOM = 59;

interface WaterDropProps {
  /** 0–1; `null` without a target: the drop is outlined only, nothing to "fill". */
  fill: number | null;
  /** Main number shown inside the drop. */
  value: string;
  unit: string;
  caption?: string;
  /** Full description for screen readers. */
  accessibilityLabel: string;
  size?: number;
}

/**
 * The fluid tracker's main visual: the brand drop filling up gently. The fill
 * animates only when the system does not ask to reduce motion.
 */
export function WaterDrop({ fill, value, unit, caption, accessibilityLabel, size = 184 }: WaterDropProps) {
  const reduced = useReducedMotion();
  const target = fill ?? 0;
  const [animated] = useState(() => new Animated.Value(target));
  const [animatedLevel, setLevel] = useState(target);
  const level = reduced ? target : animatedLevel;

  useEffect(() => {
    if (reduced) {
      animated.setValue(target);
      return;
    }
    const id = animated.addListener(({ value: v }) => setLevel(v));
    Animated.timing(animated, {
      toValue: target,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    return () => animated.removeListener(id);
  }, [animated, reduced, target]);

  const waterTop = BOTTOM - (BOTTOM - TOP) * Math.max(0, Math.min(1, level));
  const filledEnough = (fill ?? 0) > 0.55;

  return (
    <View
      style={[styles.container, { width: size, height: size }]}
      accessible
      accessibilityRole={fill === null ? 'text' : 'progressbar'}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={fill === null ? undefined : { min: 0, max: 100, now: Math.round(target * 100) }}
    >
      <Svg width={size} height={size} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}>
        <Defs>
          <ClipPath id="plyn-drop">
            <Path d={LOGO_DROP_PATH} />
          </ClipPath>
        </Defs>
        <Path d={LOGO_DROP_PATH} fill={colors.accent} />
        {fill !== null ? (
          <Rect x={0} y={waterTop} width={64} height={64} fill={colors.primary} clipPath="url(#plyn-drop)" />
        ) : null}
        <Path d={LOGO_DROP_PATH} fill="none" stroke={colors.primary} strokeWidth={1.2} />
      </Svg>
      <View style={styles.texts} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <AppText variant="title" color={filledEnough ? 'onPrimary' : 'text'} align="center" maxFontSizeMultiplier={1.3}>
          {value}
        </AppText>
        <AppText variant="label" color={filledEnough ? 'onPrimary' : 'text'} align="center" maxFontSizeMultiplier={1.3}>
          {unit}
        </AppText>
        {caption ? (
          <AppText variant="caption" color={filledEnough ? 'onPrimary' : 'textMuted'} align="center" maxFontSizeMultiplier={1.3}>
            {caption}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  texts: { position: 'absolute', top: '42%', left: '22%', right: '22%', alignItems: 'center' },
});
