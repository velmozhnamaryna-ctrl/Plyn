import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { dateText, labValueText } from '@/components/health/format';
import { RecordList } from '@/components/health/RecordList';
import { AppText, Button, Notice, Screen, SectionTitle } from '@/components/ui';
import { resultsOf } from '@/domain/labs';
import { uk } from '@/i18n/uk';
import { useHealth } from '@/providers/HealthProvider';
import { colors, spacing } from '@/theme';
import { LAB_CATEGORIES } from '@/types/health';

const h = uk.myHealth;
const t = h.labs;

/** Indicators grouped by category with the latest entered value. */
export default function LabsScreen() {
  const { indicators, labResults } = useHealth();

  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <Button label={t.add} icon={<Plus size={18} color={colors.onPrimary} />} onPress={() => router.push('/health/labs/result')} />
        <Button label={t.newIndicator} variant="ghost" onPress={() => router.push('/health/labs/indicator')} />
        <Notice>{t.noInterpretation}</Notice>

        {indicators.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {t.empty}
          </AppText>
        ) : (
          LAB_CATEGORIES.map((category) => {
            const list = indicators.filter((i) => i.category === category);
            if (list.length === 0) return null;
            return (
              <View key={category} style={styles.group}>
                <SectionTitle>{t.categories[category]}</SectionTitle>
                <RecordList
                  items={list.map((i) => {
                    const latest = resultsOf(i.id, labResults)[0];
                    return {
                      key: String(i.id),
                      title: i.name,
                      lines: [
                        i.specimen ? t.specimens[i.specimen] : undefined,
                        latest ? t.latest(labValueText(latest), dateText(latest.date)) : t.noResults,
                      ],
                      onPress: () => router.push({ pathname: '/health/labs/[id]', params: { id: String(i.id) } }),
                    };
                  })}
                />
              </View>
            );
          })
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  group: { gap: spacing.xs },
});
