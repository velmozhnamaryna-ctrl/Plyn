import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { formatNumber } from '@/domain/format';
import type { LabSeries } from '@/domain/labs';
import { daysBetween, formatUserDate } from '@/domain/localDate';
import { colors } from '@/theme';

const HEIGHT = 170;
const PAD = { top: 14, bottom: 24, left: 44, right: 14 };

/**
 * Values of one indicator in ONE unit over time. No norms, bands or colours
 * that would suggest an assessment; the values are also listed as text.
 */
export function LabChart({ series, accessibilityLabel }: { series: LabSeries; accessibilityLabel: string }) {
  const [width, setWidth] = useState(0);
  const values = series.points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.abs(max) || 1;
  const lo = min - span * 0.15;
  const hi = max + span * 0.15;
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const n = series.points.length;
  const first = series.points[0];
  const last = series.points[n - 1];
  // Horizontal position follows the dates, so uneven gaps stay visible.
  const totalDays = first && last ? daysBetween(first.date, last.date) : 0;
  const x = (i: number) => {
    const point = series.points[i];
    if (!first || !point || totalDays === 0) return PAD.left + (n === 1 ? plotW / 2 : (plotW * i) / Math.max(1, n - 1));
    return PAD.left + (plotW * daysBetween(first.date, point.date)) / totalDays;
  };
  const y = (v: number) => PAD.top + plotH - ((v - lo) / (hi - lo)) * plotH;

  return (
    <View
      style={styles.container}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {width > 0 && first && last ? (
        <Svg width={width} height={HEIGHT}>
          <Line x1={PAD.left} x2={width - PAD.right} y1={PAD.top + plotH} y2={PAD.top + plotH} stroke={colors.border} />
          <Line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.top + plotH} stroke={colors.border} />
          <SvgText x={PAD.left - 6} y={y(max) + 4} fontSize={11} fill={colors.textMuted} textAnchor="end">
            {formatNumber(max)}
          </SvgText>
          {max !== min ? (
            <SvgText x={PAD.left - 6} y={y(min) + 4} fontSize={11} fill={colors.textMuted} textAnchor="end">
              {formatNumber(min)}
            </SvgText>
          ) : null}
          <SvgText x={PAD.left} y={HEIGHT - 6} fontSize={11} fill={colors.textMuted} textAnchor="start">
            {formatUserDate(first.date)}
          </SvgText>
          {n > 1 ? (
            <SvgText x={width - PAD.right} y={HEIGHT - 6} fontSize={11} fill={colors.textMuted} textAnchor="end">
              {formatUserDate(last.date)}
            </SvgText>
          ) : null}
          <Polyline
            points={series.points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}
            fill="none"
            stroke={colors.primary}
            strokeWidth={2}
          />
          {series.points.map((p, i) => (
            <Circle key={p.resultId} cx={x(i)} cy={y(p.value)} r={4} fill={colors.primary} />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: HEIGHT, width: '100%' },
});
