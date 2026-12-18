import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DoseRow } from '@/components/care/DoseRow';
import { doseText, frequencyText } from '@/components/care/format';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { AppText, Button, Card, EmptyState, ErrorMessage, Notice, Screen, SectionTitle } from '@/components/ui';
import { capitalize, formatDayMonth, formatLocalDateLong } from '@/domain/date';
import { addDays } from '@/domain/localDate';
import { dosesOn } from '@/domain/medications';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing, touchTarget } from '@/theme';
import type { MedicationLog } from '@/types/care';

const t = uk.care.medications;

/** Schedule for any day (marks can be corrected later) and the list of medicines. */
export default function MedicationsScreen() {
  const { medications, medicationLogs, today, now, loadMedicationLogs, saveFailed } = useCare();
  const [date, setDate] = useState(today);
  const [logs, setLogs] = useState<MedicationLog[]>(medicationLogs);

  useEffect(() => {
    let active = true;
    loadMedicationLogs(date, date)
      .then((list) => active && setLogs(list))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [date, loadMedicationLogs, medicationLogs]);

  const doses = dosesOn(medications, logs, date, { ...now(), date: today });
  const year = Number(today.slice(0, 4));

  if (medications.length === 0) {
    return (
      <Screen edges={[]}>
        <DemoModeNotice compact />
        <EmptyState
          title={t.screenTitle}
          description={t.empty}
          action={<Button label={t.add} icon={<Plus size={18} color={colors.onPrimary} />} onPress={() => router.push('/today/medications/edit')} />}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        {saveFailed ? <ErrorMessage message={uk.care.saveError} /> : null}
        <SectionTitle>{t.scheduleTitle}</SectionTitle>
        <View style={styles.nav}>
          <NavButton label={t.previousDay} icon="left" onPress={() => setDate(addDays(date, -1))} />
          <AppText variant="bodyStrong" align="center" style={styles.flex} accessibilityLiveRegion="polite">
            {capitalize(formatLocalDateLong(date))}
          </AppText>
          <NavButton label={t.nextDay} icon="right" onPress={() => setDate(addDays(date, 1))} />
        </View>
        <Card>
          {doses.length === 0 ? (
            <AppText variant="callout" color="textMuted">
              {t.noneToday}
            </AppText>
          ) : (
            doses.map((dose) => <DoseRow key={`${dose.medication.id}-${dose.time ?? 'any'}-${date}`} dose={dose} />)
          )}
        </Card>
        <Notice>{t.disclaimer}</Notice>

        <SectionTitle>{t.myMedications}</SectionTitle>
        <Card padded={false}>
          {medications.map((m, index) => {
            const finished = m.endDate !== undefined && m.endDate < today;
            const details = [
              doseText(m),
              m.form ? t.forms[m.form] : undefined,
              frequencyText(m),
              m.times.join(', ') || t.noTime,
              t.period(formatDayMonth(m.startDate, year), m.endDate ? formatDayMonth(m.endDate, year) : undefined),
              finished ? t.finished : undefined,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                accessibilityLabel={t.edit(m.name)}
                accessibilityHint={details}
                onPress={() => router.push({ pathname: '/today/medications/edit', params: { id: String(m.id) } })}
                style={({ pressed }) => [styles.medRow, index > 0 && styles.separator, pressed && styles.pressed]}
              >
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" color={finished ? 'textMuted' : 'text'}>
                    {m.name}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {details}
                  </AppText>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </Pressable>
            );
          })}
        </Card>
        <Button label={t.add} variant="secondary" icon={<Plus size={18} color={colors.text} />} onPress={() => router.push('/today/medications/edit')} />
      </View>
    </Screen>
  );
}

function NavButton({ label, onPress, icon }: { label: string; onPress: () => void; icon: 'left' | 'right' }) {
  const Icon = icon === 'left' ? ChevronLeft : ChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
    >
      <Icon size={22} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  navButton: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  medRow: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pressed: { opacity: 0.7 },
});
