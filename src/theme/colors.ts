/**
 * Brand palette of «плин». The five brand colors come from the design brief;
 * the remaining values are derived neutrals and states chosen to keep
 * WCAG AA contrast (checked in src/theme/__tests__/contrast.test.ts).
 */
export const palette = {
  primary: '#427B72',
  secondary: '#DCECE4',
  background: '#F7F6F1',
  accent: '#D9E8EE',
  text: '#254D43',
} as const;

export const colors = {
  ...palette,
  /** Pressed state of primary surfaces. */
  primaryPressed: '#36665E',
  /** Text and icons placed on top of `primary`. */
  onPrimary: '#FFFFFF',
  /** Cards, inputs and dialogs. */
  surface: '#FFFFFF',
  /** Secondary text: hints, captions, subtitles. */
  textMuted: '#4F665F',
  /** Hairlines and input borders. */
  border: '#D5D9D1',
  /** Input border must reach 3:1 against the surface (WCAG 1.4.11). */
  borderStrong: '#7E918A',
  danger: '#A3392F',
  dangerSurface: '#F8E7E4',
  /** Semi-transparent backdrop behind dialogs. */
  scrim: 'rgba(37, 77, 67, 0.45)',
} as const;

export type ColorToken = keyof typeof colors;
