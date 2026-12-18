import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { isActiveStatus } from '@/domain/stones';
import { BLADDER_POINT, MAP_HEIGHT, MAP_WIDTH, mirror, URETHRA_POINT, type MapMarker, type MapPoint } from '@/domain/stoneMap';
import { uk } from '@/i18n/uk';
import { colors, spacing } from '@/theme';

const m = uk.myHealth.map;

// Patient's right side (viewer's left); the left side is mirrored.
const KIDNEY = { cx: 85, cy: 100, rx: 32, ry: 52 };
const URETER: MapPoint[] = [
  { x: 118, y: 126 },
  { x: 121, y: 168 },
  { x: 124, y: 214 },
  { x: 130, y: 256 },
  { x: 136, y: 284 },
  { x: 140, y: 292 },
];
const points = (list: MapPoint[]) => list.map((p) => `${p.x},${p.y}`).join(' ');
// Renal sinus notch, drawn as a short arc on the medial edge.
const HILUM = 'M 112 84 Q 100 104 112 124';
const mirroredHilum = 'M 188 84 Q 200 104 188 124';

interface StoneMapProps {
  markers: MapMarker[];
  onPressStone?: (stoneId: number) => void;
  /**
   * A past examination: markers show what was recorded then, so today's
   * status of a stone does not restyle them.
   */
  historical?: boolean;
}

/**
 * A schematic front view of the urinary system with numbered markers for the
 * entered records. Not to scale and not a diagnostic image; the numbered text
 * list next to it is the accessible equivalent.
 */
export function StoneMap({ markers, onPressStone, historical = false }: StoneMapProps) {
  const placed = markers.filter((mk) => mk.point);
  const mirroredKidney = mirror({ x: KIDNEY.cx, y: KIDNEY.cy });
  return (
    <View style={styles.container}>
      <View style={styles.frame} accessible accessibilityRole="image" accessibilityLabel={m.a11ySummary(placed.length)}>
        <Svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} style={styles.svg}>
          <SvgText x={KIDNEY.cx} y={26} fontSize={14} fontWeight="600" fill={colors.text} textAnchor="middle">
            {m.rightLabel}
          </SvgText>
          <SvgText x={mirroredKidney.x} y={26} fontSize={14} fontWeight="600" fill={colors.text} textAnchor="middle">
            {m.leftLabel}
          </SvgText>
          <Line x1={MAP_WIDTH / 2} x2={MAP_WIDTH / 2} y1={12} y2={270} stroke={colors.border} strokeDasharray="3 5" />

          <G fill={colors.secondary} stroke={colors.primary} strokeWidth={2}>
            <Ellipse cx={KIDNEY.cx} cy={KIDNEY.cy} rx={KIDNEY.rx} ry={KIDNEY.ry} />
            <Ellipse cx={mirroredKidney.x} cy={KIDNEY.cy} rx={KIDNEY.rx} ry={KIDNEY.ry} />
          </G>
          <G fill="none" stroke={colors.primary} strokeWidth={2}>
            <Path d={HILUM} />
            <Path d={mirroredHilum} />
          </G>
          <G fill="none" stroke={colors.primary} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points={points(URETER)} />
            <Polyline points={points(URETER.map(mirror))} />
          </G>
          <Ellipse
            cx={BLADDER_POINT.x}
            cy={BLADDER_POINT.y + 2}
            rx={30}
            ry={28}
            fill={colors.secondary}
            stroke={colors.primary}
            strokeWidth={2}
          />
          <Line
            x1={URETHRA_POINT.x}
            x2={URETHRA_POINT.x}
            y1={BLADDER_POINT.y + 30}
            y2={URETHRA_POINT.y + 18}
            stroke={colors.primary}
            strokeWidth={4}
            strokeLinecap="round"
          />

          {placed.map((mk) => {
            const p = mk.point as MapPoint;
            const past = !historical && !isActiveStatus(mk.stone.status);
            const approximate = mk.placement.kind === 'placed' && mk.placement.precision === 'organ';
            const fill = past ? colors.surface : approximate ? colors.surface : colors.primary;
            const stroke = past ? colors.borderStrong : colors.primary;
            const text = past ? colors.textMuted : approximate ? colors.primary : colors.onPrimary;
            return (
              <G key={mk.stone.id} onPress={onPressStone ? () => onPressStone(mk.stone.id) : undefined}>
                <Circle cx={p.x} cy={p.y} r={20} fill="transparent" />
                <Circle
                  cx={p.x}
                  cy={p.y}
                  r={11}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={2}
                  strokeDasharray={approximate || past ? '3 3' : undefined}
                />
                <SvgText x={p.x} y={p.y + 4} fontSize={12} fontWeight="700" fill={text} textAnchor="middle">
                  {String(mk.number)}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </View>
      <AppText variant="caption" color="textMuted">
        {m.orientation}
      </AppText>
      <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <LegendItem kind="exact" label={m.legendExact} />
        <LegendItem kind="approx" label={m.legendApprox} />
        {historical ? null : <LegendItem kind="past" label={m.legendPast} />}
      </View>
    </View>
  );
}

function LegendItem({ kind, label }: { kind: 'exact' | 'approx' | 'past'; label: string }) {
  return (
    <View style={styles.legendItem}>
      <Svg width={18} height={18}>
        <Circle
          cx={9}
          cy={9}
          r={7}
          fill={kind === 'exact' ? colors.primary : colors.surface}
          stroke={kind === 'past' ? colors.borderStrong : colors.primary}
          strokeWidth={2}
          strokeDasharray={kind === 'exact' ? undefined : '3 3'}
        />
      </Svg>
      <AppText variant="caption">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  frame: { width: '100%', maxWidth: 360, alignSelf: 'center' },
  svg: { width: '100%', aspectRatio: MAP_WIDTH / MAP_HEIGHT },
  legend: { gap: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
