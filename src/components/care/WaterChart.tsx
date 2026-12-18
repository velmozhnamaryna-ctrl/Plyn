import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { formatDayMonthShort, formatWeekdayShort } from '@/domain/date';
import type { WaterDay } from '@/domain/water';
import { uk } from '@/i18n/uk';
import { colors, spacing } from '@/theme';

const HEIGHT = 160;
const LABEL_SPACE = 20;

interface WaterChartProps {
  days: WaterDay[];
  targetMl?: number;
  accessibilityLabel: string;
}

/**
 * Daily totals as bars. A day without records has no bar and a small dash; a
 * day marked "no fluid" shows a flat bar at zero. The numbers are also listed
 * below the chart for screen readers.
 */
export function WaterChart({ days, targetMl, accessibilityLabel }: WaterChartProps) {
  const [width, setWidth] = useState(0);
  const max = Math.max(1, targetMl ?? 0, ...days.map((d) => d.totalMl ?? 0));
  const plot = HEIGHT - LABEL_SPACE;
  const step = days.length > 0 ? width / days.length : 0;
  const barWidth = Math.max(2, Math.min(28, step * 0.6));
  const labelEvery = days.length <= 7 ? 1 : days.length <= 31 ? 7 : 30;
  const y = (ml: number) => plot - (ml / max) * (plot - 8);

  return (
    <View
      style={styles.container}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          <Line x1={0} x2={width} y1={plot} y2={plot} stroke={colors.border} strokeWidth={1} />
          {targetMl ? (
            <Line x1={0} x2={width} y1={y(targetMl)} y2={y(targetMl)} stroke={colors.borderStrong} strokeDasharray="4 4" strokeWidth={1} />
          ) : null}
          {days.map((day, i) => {
            const cx = step * i + step / 2;
            const label =
              i % labelEvery === 0 ? (days.length <= 7 ? formatWeekdayShort(day.date) : formatDayMonthShort(day.date)) : null;
            return (
              <G key={day.date}>
                {day.totalMl === null ? (
                  <Line x1={cx - 3} x2={cx + 3} y1={plot - 3} y2={plot - 3} stroke={colors.textMuted} strokeWidth={1.5} />
                ) : day.totalMl === 0 ? (
                  <Rect x={cx - barWidth / 2} y={plot - 3} width={barWidth} height={3} rx={1.5} fill={colors.textMuted} />
                ) : (
                  <Rect
                    x={cx - barWidth / 2}
                    y={y(day.totalMl)}
                    width={barWidth}
                    height={plot - y(day.totalMl)}
                    rx={Math.min(6, barWidth / 2)}
                    fill={colors.primary}
                  />
                )}
                {label ? (
                  <SvgText x={cx} y={HEIGHT - 4} fontSize={11} fill={colors.textMuted} textAnchor="middle">
                    {label}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
        </Svg>
      ) : null}
      <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <AppText variant="caption" color="textMuted">
          {uk.care.water.historyScreen.legendNoRecords}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {uk.care.water.historyScreen.legendZero}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  legend: { gap: spacing.xxs },
});
