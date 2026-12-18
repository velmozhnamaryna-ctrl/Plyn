import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

/** SVG path data shared with scripts/generate-assets.mjs. */
export const LOGO_DROP_PATH =
  'M32 5C32 5 13 26.5 13 40.5C13 51 21.5 59 32 59C42.5 59 51 51 51 40.5C51 26.5 32 5 32 5Z';
export const LOGO_WAVE_PATH = 'M20 41.5C24 37.5 28 37.5 32 41.5C36 45.5 40 45.5 44 41.5';

interface LogoProps {
  size?: number;
  color?: string;
  waveColor?: string;
}

/** Minimal drop with a smooth wave. Decorative: hidden from screen readers. */
export function Logo({ size = 64, color = colors.primary, waveColor = colors.background }: LogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d={LOGO_DROP_PATH} fill={color} />
      <Path
        d={LOGO_WAVE_PATH}
        stroke={waveColor}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}
