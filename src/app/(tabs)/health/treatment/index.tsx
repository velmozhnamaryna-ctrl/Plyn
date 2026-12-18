import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { doseText, frequencyText } from '@/components/care/format';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { dateText } from '@/components/health/format';
import { RecordList } from '@/components/health/RecordList';
import { AppText, Button, Screen, SectionTitle } from '@/components/ui';
import { sortByDateDesc } from '@/domain/healthRecords';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { useHealth } from '@/providers/HealthProvider';
import { colors, spacing } from '@/theme';

const h = uk.myHealth;
const t = h.treatment;

/**
 * Medicines come from «Сьогодні» (one model, one set of reminders); this
 * screen only shows them and adds the history of procedures.
 */
export default function TreatmentScreen() {
  const { medications } = useCare();
  const { procedures } = useHealth();

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <SectionTitle>{t.medications}</SectionTitle>
        <AppText variant="caption" color="textMuted">
          {t.medicationsHint}
        </AppText>
        {medications.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {t.medicationsEmpty}
          </AppText>
        ) : (
          <RecordList
            items={medications.map((m) => ({
              key: String(m.id),
              title: m.name,
              lines: [doseText(m), frequencyText(m)],
              onPress: () => router.push({ pathname: '/today/medications/edit', params: { id: String(m.id) } }),
            }))}
          />
        )}
        <Button label={t.medicationsOpen} variant="secondary" onPress={() => router.push('/today/medications')} />

        <SectionTitle>{t.procedures}</SectionTitle>
        {procedures.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {t.proceduresEmpty}
          </AppText>
        ) : (
          <RecordList
            items={sortByDateDesc(procedures).map((p) => ({
              key: String(p.id),
              overline: [dateText(p.date), p.side ? h.side[p.side] : undefined].filter(Boolean).join(' · '),
              title: p.kindNote ? `${t.kinds[p.kind]}: ${p.kindNote}` : t.kinds[p.kind],
              lines: [p.facility, p.result],
              onPress: () => router.push({ pathname: '/health/treatment/procedure', params: { id: String(p.id) } }),
            }))}
          />
        )}
        <Button
          label={t.addProcedure}
          icon={<Plus size={18} color={colors.onPrimary} />}
          onPress={() => router.push('/health/treatment/procedure')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
});
