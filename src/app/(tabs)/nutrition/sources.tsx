import { StyleSheet, View } from 'react-native';

import { RecordList } from '@/components/health/RecordList';
import { ResearchBanner } from '@/components/nutrition/ResearchBanner';
import { AppText, Card, Screen, SectionTitle } from '@/components/ui';
import { sourceCleared } from '@/domain/foodPublication';
import { uk } from '@/i18n/uk';
import { useNutrition } from '@/providers/NutritionProvider';
import { spacing } from '@/theme';

const s = uk.nutrition.sources;
const t = uk.nutrition.observation;

/** How the catalogue treats data, and which sources it contains. */
export default function SourcesScreen() {
  const { catalog } = useNutrition();
  return (
    <Screen edges={[]}>
      <View style={styles.stack}>
        <ResearchBanner catalog={catalog} />
        <AppText variant="body">{s.intro}</AppText>
        <Card>
          <View style={styles.rules}>
            {s.rules.map((rule) => (
              <AppText key={rule} variant="callout">
                {`• ${rule}`}
              </AppText>
            ))}
          </View>
        </Card>
        <AppText variant="callout" color="textMuted">
          {s.offline}
        </AppText>

        <SectionTitle>{s.listTitle}</SectionTitle>
        {catalog.sources.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {s.noSources}
          </AppText>
        ) : (
          <RecordList
            items={catalog.sources.map((source) => ({
              key: source.id,
              title: source.name,
              lines: [
                source.license ? `${t.license}: ${source.license}` : `${t.license}: —`,
                `${t.reuse}: ${sourceCleared(source) ? uk.nutrition.reuseCleared : uk.nutrition.reusePending}`,
                source.version ? `${t.version}: ${source.version}` : undefined,
                source.accessDate ? `${t.accessed}: ${source.accessDate}` : undefined,
                source.url,
              ],
            }))}
          />
        )}
        <AppText variant="caption" color="textMuted">
          {s.catalogVersion(catalog.schemaVersion)}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  rules: { gap: spacing.sm },
});
