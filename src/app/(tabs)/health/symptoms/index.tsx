import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { EmergencyCard } from '@/components/health/EmergencyCard';
import { dateText, painText } from '@/components/health/format';
import { RecordList, type RecordItem } from '@/components/health/RecordList';
import { AppText, Button, Screen, SectionTitle } from '@/components/ui';
import { buildDiary, type DiaryItem } from '@/domain/symptoms';
import { uk } from '@/i18n/uk';
import { useHealth } from '@/providers/HealthProvider';
import { colors, spacing } from '@/theme';
import type { SymptomEntry } from '@/types/health';

const h = uk.myHealth;
const t = h.symptoms;
const levels = uk.care.wellbeing.levels;

function symptomLines(entry: SymptomEntry): (string | undefined)[] {
  const where = [...entry.locations.map((l) => t.locations[l]), entry.locationNote].filter(Boolean).join(', ');
  const other = [...entry.symptoms.filter((s) => s !== 'other').map((s) => t.accompanying[s]), entry.symptomsNote]
    .filter(Boolean)
    .join(', ');
  return [where || undefined, entry.duration ? t.durations[entry.duration] : undefined, other || undefined, entry.notes];
}

function itemOf(item: DiaryItem): RecordItem {
  const when = `${dateText(item.date)}, ${item.time}`;
  if (item.kind === 'wellbeing') {
    return {
      key: item.key,
      overline: `${when} · ${t.quickWellbeing}`,
      title: levels[item.wellbeing.level],
      lines: [item.wellbeing.note],
    };
  }
  return {
    key: item.key,
    overline: when,
    title: painText(item.entry),
    lines: [...symptomLines(item.entry), item.wellbeing ? `${t.form.wellbeing}: ${levels[item.wellbeing.level]}` : undefined],
    onPress: () => router.push({ pathname: '/health/symptoms/edit', params: { id: String(item.entry.id) } }),
  };
}

/**
 * Symptom entries and the quick wellbeing marks from «Сьогодні» in one
 * timeline. Nothing here is scored or interpreted.
 */
export default function SymptomsScreen() {
  const { symptoms, wellbeing } = useHealth();
  const diary = buildDiary(symptoms, wellbeing);
  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <EmergencyCard />
        <Button label={t.add} icon={<Plus size={18} color={colors.onPrimary} />} onPress={() => router.push('/health/symptoms/edit')} />
        <AppText variant="caption" color="textMuted">
          {h.emergency.noAssessment}
        </AppText>
        <SectionTitle>{t.title}</SectionTitle>
        {diary.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {t.empty}
          </AppText>
        ) : (
          <RecordList items={diary.map(itemOf)} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
});
