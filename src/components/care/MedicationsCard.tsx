import { router } from 'expo-router';
import { Pill, Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card } from '@/components/ui';
import { dosesOn } from '@/domain/medications';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing } from '@/theme';

import { CardHeader } from './CardHeader';
import { DoseRow } from './DoseRow';

const t = uk.care.medications;

export function MedicationsCard() {
  const { medications, medicationLogs, today, now } = useCare();
  const doses = dosesOn(medications, medicationLogs, today, { ...now(), date: today });
  const marked = doses.filter((d) => d.status === 'taken' || d.status === 'skipped').length;

  return (
    <Card style={styles.card}>
      <CardHeader icon={<Pill size={20} color={colors.primary} />} title={t.title} />
      {medications.length === 0 ? (
        <>
          <AppText variant="callout" color="textMuted">
            {t.empty}
          </AppText>
          <Button
            label={t.add}
            variant="secondary"
            icon={<Plus size={18} color={colors.text} />}
            onPress={() => router.push('/today/medications/edit')}
          />
        </>
      ) : (
        <>
          {doses.length === 0 ? (
            <AppText variant="callout" color="textMuted">
              {t.noneToday}
            </AppText>
          ) : (
            <>
              <AppText variant="caption" color="textMuted">
                {t.progress(marked, doses.length)}
              </AppText>
              <View>
                {doses.map((dose) => (
                  <DoseRow key={`${dose.medication.id}-${dose.time ?? 'any'}`} dose={dose} />
                ))}
              </View>
            </>
          )}
          <Button label={t.open} variant="ghost" onPress={() => router.push('/today/medications')} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
});
