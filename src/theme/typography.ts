import type { TextStyle } from 'react-native';

/**
 * Typography uses the platform system font (San Francisco / Roboto), which
 * supports Cyrillic and respects the user's Dynamic Type / font size setting.
 * Line heights are scaled by React Native together with the font size.
 */
export const typography = {
  display: { fontSize: 34, lineHeight: 41, fontWeight: '600', letterSpacing: -0.4 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '600', letterSpacing: -0.2 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  callout: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

/**
 * Upper bound for font scaling in places with fixed geometry (tab bar).
 * Body text is never capped.
 */
export const compactMaxFontScale = 1.4;
