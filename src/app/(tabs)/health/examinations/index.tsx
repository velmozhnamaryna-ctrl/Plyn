import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { appointmentWhat } from '@/components/care/format';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { dateText, stoneTitle } from '@/components/health/format';
import { RecordList } from '@/components/health/RecordList';
import { AppText, Button, Screen, SectionTitle } from '@/components/ui';
import { splitAppointments } from '@/domain/appointments';
import { examinationKindFor, isHealthAppointment, sortByDateDesc } from '@/domain/healthRecords';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import { colors, spacing } from '@/theme';

const h = uk.myHealth;
const t = h.examinations;

/** Journal of examinations, newest first; past planned ones can be filled in. */
export default function ExaminationsScreen() {
  const { examinations, stones } = useHealth();
  const { appointments, today, now } = useCare();
  const recorded = new Set(examinations.map((e) => e.appointmentId).filter((id) => id !== undefined));
  const { past } = splitAppointments(appointments, { ...now(), date: today });
  const toFill = past.filter((a) => examinationKindFor(a) && isHealthAppointment(a) && !recorded.has(a.id)).slice(0, 3);

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <Button label={t.add} icon={<Plus size={18} color={colors.onPrimary} />} onPress={() => router.push('/health/examinations/edit')} />

        {toFill.length > 0 ? (
          <>
            <SectionTitle>{t.fromAppointment}</SectionTitle>
            <RecordList
              items={toFill.map((a) => ({
                key: `a${a.id}`,
                title: t.fromAppointmentItem(appointmentWhat(a), dateText(a.date)),
                lines: [a.location],
                onPress: () => router.push({ pathname: '/health/examinations/edit', params: { appointmentId: String(a.id) } }),
              }))}
            />
          </>
        ) : null}

        {examinations.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {t.empty}
          </AppText>
        ) : (
          <RecordList
            items={sortByDateDesc(examinations).map((e) => ({
              key: String(e.id),
              overline: dateText(e.date),
              title: e.kindNote ? `${t.kinds[e.kind]}: ${e.kindNote}` : t.kinds[e.kind],
              lines: [
                e.facility,
                e.stoneIds.length > 0
                  ? `${t.card.stones}: ${e.stoneIds
                      .map((id) => stones.find((s) => s.id === id))
                      .filter((s) => s !== undefined)
                      .map((s) => stoneTitle(s, stones))
                      .join(', ')}`
                  : undefined,
              ],
              onPress: () => router.push({ pathname: '/health/examinations/[id]', params: { id: String(e.id) } }),
            }))}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
});
