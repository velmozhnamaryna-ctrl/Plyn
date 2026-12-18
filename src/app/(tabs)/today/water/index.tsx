import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { volume } from '@/components/care/format';
import { WaterChart } from '@/components/care/WaterChart';
import { WaterDayView } from '@/components/care/WaterDayView';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { AppText, Button, Card, Chip, Screen, SectionTitle, TextField } from '@/components/ui';
import { capitalize, formatDayMonth, formatLocalDateLong } from '@/domain/date';
import {
  addDays,
  daysBetween,
  endOfMonth,
  formatUserDate,
  parseUserDate,
  startOfMonth,
  startOfWeek,
} from '@/domain/localDate';
import { summarizeWater } from '@/domain/water';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing, touchTarget } from '@/theme';
import type { LocalDate, WaterLog } from '@/types/care';

const t = uk.care.water.historyScreen;
type Period = 'day' | 'week' | 'month' | 'custom';
const MAX_RANGE_DAYS = 366;

function rangeFor(period: Period, anchor: LocalDate, custom: { from: LocalDate; to: LocalDate }) {
  switch (period) {
    case 'day':
      return { from: anchor, to: anchor };
    case 'week': {
      const from = startOfWeek(anchor);
      return { from, to: addDays(from, 6) };
    }
    case 'month':
      return { from: startOfMonth(anchor), to: endOfMonth(anchor) };
    case 'custom':
      return custom;
  }
}

function shift(period: Period, anchor: LocalDate, direction: -1 | 1): LocalDate {
  if (period === 'day') return addDays(anchor, direction);
  if (period === 'week') return addDays(anchor, 7 * direction);
  const start = startOfMonth(anchor);
  return direction === 1 ? addDays(endOfMonth(start), 1) : startOfMonth(addDays(start, -1));
}

/** Fluid statistics for a day, week, month or any period, with editable days. */
export default function WaterHistoryScreen() {
  const { profile } = useReadyData();
  const { today, loadWater, waterVersion } = useCare();
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(today);
  const [custom, setCustom] = useState({ from: addDays(today, -13), to: today });
  const [fromText, setFromText] = useState(formatUserDate(custom.from));
  const [toText, setToText] = useState(formatUserDate(custom.to));
  const [rangeError, setRangeError] = useState(false);
  const [logs, setLogs] = useState<WaterLog[]>([]);

  const range = rangeFor(period, anchor, custom);
  // Future days are not part of statistics.
  const statsTo = range.to > today ? today : range.to;

  useEffect(() => {
    let active = true;
    loadWater(range.from, range.to)
      .then((list) => active && setLogs(list))
      .catch(() => active && setLogs([]));
    return () => {
      active = false;
    };
  }, [range.from, range.to, loadWater, waterVersion]);

  const summary = useMemo(
    () => (range.from <= statsTo ? summarizeWater(logs, range.from, statsTo) : null),
    [logs, range.from, statsTo],
  );

  const periodLabel =
    range.from === range.to
      ? capitalize(formatLocalDateLong(range.from))
      : `${formatDayMonth(range.from, Number(today.slice(0, 4)))} — ${formatDayMonth(range.to, Number(today.slice(0, 4)))}`;

  function applyCustom() {
    const from = parseUserDate(fromText);
    const to = parseUserDate(toText);
    if (!from || !to || from > to || daysBetween(from, to) >= MAX_RANGE_DAYS) {
      setRangeError(true);
      return;
    }
    setRangeError(false);
    setCustom({ from, to });
  }

  const canGoNext = period !== 'custom' && shift(period, anchor, 1) <= today;

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <View style={styles.chips} accessibilityRole="tablist">
          {(['day', 'week', 'month', 'custom'] as const).map((p) => (
            <Chip key={p} label={t.periods[p]} selected={period === p} onPress={() => setPeriod(p)} />
          ))}
        </View>

        {period === 'custom' ? (
          <Card style={styles.stack}>
            <View style={styles.row}>
              <View style={styles.field}>
                <TextField label={t.from} hint={uk.care.water.entryScreen.dateHint} value={fromText} onChangeText={setFromText} maxLength={10} />
              </View>
              <View style={styles.field}>
                <TextField label={t.to} hint={uk.care.water.entryScreen.dateHint} value={toText} onChangeText={setToText} maxLength={10} />
              </View>
            </View>
            {rangeError ? (
              <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
                {t.rangeError}
              </AppText>
            ) : null}
            <Button label={t.show} variant="secondary" onPress={applyCustom} />
          </Card>
        ) : (
          <View style={styles.nav}>
            <NavButton label={t.previous} onPress={() => setAnchor(shift(period, anchor, -1))} icon="left" />
            <AppText variant="bodyStrong" align="center" style={styles.flex} accessibilityLiveRegion="polite">
              {periodLabel}
            </AppText>
            <NavButton label={t.next} onPress={() => setAnchor(shift(period, anchor, 1))} icon="right" disabled={!canGoNext} />
          </View>
        )}

        {period === 'day' ? (
          <WaterDayView date={anchor} />
        ) : summary ? (
          <>
            <Card style={styles.stack}>
              <View style={styles.stats}>
                <Stat label={t.total} value={uk.care.ml(volume(summary.totalMl))} />
                <Stat label={t.average} value={summary.averageMl === null ? t.noAverage : uk.care.ml(volume(summary.averageMl))} />
              </View>
              <AppText variant="caption" color="textMuted">
                {`${t.recordedDays(summary.recordedDays, summary.days.length)}. ${t.averageHint}`}
              </AppText>
              {summary.recordedDays === 0 ? (
                <AppText variant="callout" color="textMuted">
                  {t.empty}
                </AppText>
              ) : null}
              <WaterChart
                days={summary.days}
                targetMl={profile.context.fluidTargetMl}
                accessibilityLabel={t.chartLabel(periodLabel)}
              />
            </Card>

            <SectionTitle>{t.daysTitle}</SectionTitle>
            <Card padded={false}>
              {[...summary.days].reverse().map((day, index) => {
                const value =
                  day.totalMl === null ? t.noRecords : day.totalMl === 0 ? t.zeroDay : uk.care.ml(volume(day.totalMl));
                const dayLabel = capitalize(formatLocalDateLong(day.date));
                return (
                  <Pressable
                    key={day.date}
                    accessibilityRole="button"
                    accessibilityLabel={t.dayLabel(dayLabel, value)}
                    accessibilityHint={t.openDay(dayLabel)}
                    onPress={() => router.push({ pathname: '/today/water/day/[date]', params: { date: day.date } })}
                    style={({ pressed }) => [styles.dayRow, index > 0 && styles.separator, pressed && styles.pressed]}
                  >
                    <AppText variant="callout" style={styles.flex}>
                      {dayLabel}
                    </AppText>
                    <AppText variant="callout" color={day.totalMl === null ? 'textMuted' : 'text'}>
                      {value}
                    </AppText>
                    <ChevronRight size={18} color={colors.textMuted} />
                  </Pressable>
                );
              })}
            </Card>
          </>
        ) : (
          <AppText variant="callout" color="textMuted">
            {t.empty}
          </AppText>
        )}
      </View>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <AppText variant="heading">{value}</AppText>
    </View>
  );
}

function NavButton({ label, onPress, icon, disabled }: { label: string; onPress: () => void; icon: 'left' | 'right'; disabled?: boolean }) {
  const Icon = icon === 'left' ? ChevronLeft : ChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.navButton, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Icon size={22} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stack: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  field: { flexGrow: 1, flexBasis: 140 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  navButton: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  stats: { flexDirection: 'row', gap: spacing.lg, flexWrap: 'wrap' },
  stat: { flexGrow: 1, flexBasis: 120, gap: spacing.xxs },
  dayRow: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.35 },
});
