import { colors, palette } from '../colors';
import { contrastRatio } from '../contrast';

describe('design tokens', () => {
  it('keeps the brand palette from the design brief', () => {
    expect(palette).toEqual({
      primary: '#427B72',
      secondary: '#DCECE4',
      background: '#F7F6F1',
      accent: '#D9E8EE',
      text: '#254D43',
    });
  });

  // WCAG AA: 4.5:1 for normal text.
  it.each([
    ['text on background', colors.text, colors.background],
    ['text on surface', colors.text, colors.surface],
    ['text on secondary', colors.text, colors.secondary],
    ['text on accent', colors.text, colors.accent],
    ['muted text on background', colors.textMuted, colors.background],
    ['muted text on surface', colors.textMuted, colors.surface],
    ['button label on primary', colors.onPrimary, colors.primary],
    ['button label on pressed primary', colors.onPrimary, colors.primaryPressed],
    ['primary text on background', colors.primary, colors.background],
    ['danger text on surface', colors.danger, colors.surface],
    ['text on danger surface', colors.text, colors.dangerSurface],
    ['danger text on danger surface', colors.danger, colors.dangerSurface],
  ])('%s meets 4.5:1', (_name, foreground, background) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });

  // WCAG 1.4.11: 3:1 for input borders and focus indicators.
  it('input borders meet 3:1 against the surface', () => {
    expect(contrastRatio(colors.borderStrong, colors.surface)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(colors.primary, colors.surface)).toBeGreaterThanOrEqual(3);
  });

  it('computes known reference ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });
});
