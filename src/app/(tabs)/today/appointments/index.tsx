import { router } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { appointmentWhat, appointmentWhen } from '@/components/care/format';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { AppText, Button, Card, Screen, SectionTitle } from '@/components/ui';
import { splitAppointments } from '@/domain/appointments';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing, touchTarget } from '@/theme';
import type { Appointment } from '@/types/care';

const t = uk.care.appointments;

export default function AppointmentsScreen() {
  const { appointments, today, now } = useCare();
  const { upcoming, past } = splitAppointments(appointments, { ...now(), date: today });

  const list = (items: Appointment[]) => (
    <Card padded={false}>
      {items.map((a, index) => {
        const details = [appointmentWhen(a, today), a.location].filter(Boolean).join(' · ');
        return (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            accessibilityLabel={t.edit(appointmentWhat(a))}
            accessibilityHint={details}
            onPress={() => router.push({ pathname: '/today/appointments/edit', params: { id: String(a.id) } })}
            style={({ pressed }) => [styles.row, index > 0 && styles.separator, pressed && styles.pressed]}
          >
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{appointmentWhat(a)}</AppText>
              <AppText variant="caption" color="textMuted">
                {details}
              </AppText>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </Pressable>
        );
      })}
    </Card>
  );

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <Button label={t.add} icon={<Plus size={18} color={colors.onPrimary} />} onPress={() => router.push('/today/appointments/edit')} />
        <SectionTitle>{t.upcoming}</SectionTitle>
        {upcoming.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {t.noUpcoming}
          </AppText>
        ) : (
          list(upcoming)
        )}
        {past.length > 0 ? (
          <>
            <SectionTitle>{t.past}</SectionTitle>
            {list(past)}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  row: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pressed: { opacity: 0.7 },
  flex: { flex: 1, gap: spacing.xxs },
});
