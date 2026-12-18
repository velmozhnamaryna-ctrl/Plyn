import { router } from 'expo-router';
import { CalendarClock, MapPin, Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card } from '@/components/ui';
import { splitAppointments } from '@/domain/appointments';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing } from '@/theme';

import { CardHeader } from './CardHeader';
import { appointmentWhat, appointmentWhen } from './format';

const t = uk.care.appointments;

export function AppointmentsCard() {
  const { appointments, today, now } = useCare();
  const { upcoming } = splitAppointments(appointments, { ...now(), date: today });
  const next = upcoming[0];

  return (
    <Card style={styles.card}>
      <CardHeader icon={<CalendarClock size={20} color={colors.primary} />} title={t.title} />
      {next ? (
        <View
          style={styles.next}
          accessible
          accessibilityLabel={[appointmentWhat(next), appointmentWhen(next, today), next.location].filter(Boolean).join(', ')}
        >
          <AppText variant="caption" color="textMuted">
            {uk.care.appointments.upcoming}
          </AppText>
          <AppText variant="bodyStrong">{appointmentWhat(next)}</AppText>
          <AppText variant="body">{appointmentWhen(next, today)}</AppText>
          {next.location ? (
            <View style={styles.row}>
              <MapPin size={16} color={colors.textMuted} />
              <AppText variant="callout" color="textMuted">
                {next.location}
              </AppText>
            </View>
          ) : null}
          {upcoming.length > 1 ? (
            <AppText variant="caption" color="textMuted">
              {t.more(upcoming.length - 1)}
            </AppText>
          ) : null}
        </View>
      ) : (
        <AppText variant="callout" color="textMuted">
          {t.empty}
        </AppText>
      )}
      <View style={styles.actions}>
        <Button
          label={t.add}
          variant="secondary"
          icon={<Plus size={18} color={colors.text} />}
          onPress={() => router.push('/today/appointments/edit')}
        />
        {appointments.length > 0 ? <Button label={t.open} variant="ghost" onPress={() => router.push('/today/appointments')} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  next: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
