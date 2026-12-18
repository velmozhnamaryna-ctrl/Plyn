import Constants from 'expo-constants';
import { StyleSheet, View } from 'react-native';

import { Logo } from '@/components/brand/Logo';
import { AppText, Card, List, ListItem, Screen, SectionTitle } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { spacing } from '@/theme';

export default function AboutScreen() {
  const version = Constants.expoConfig?.version ?? '—';

  return (
    <Screen edges={[]}>
      <View style={styles.hero}>
        <Logo size={56} />
        <AppText variant="heading" color="primary" align="center">
          {uk.app.slogan}
        </AppText>
      </View>

      <SectionTitle>{uk.about.purposeTitle}</SectionTitle>
      <Card style={styles.texts}>
        <AppText>{uk.about.purpose}</AppText>
        <AppText variant="callout" color="textMuted">
          {uk.app.disclaimer}
        </AppText>
        <AppText variant="callout" color="textMuted">
          {uk.app.doctorPriority}
        </AppText>
      </Card>

      <SectionTitle>{uk.about.versionLabel}</SectionTitle>
      <List>
        <ListItem title={`${uk.app.name} ${version}`} />
      </List>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  texts: { gap: spacing.sm },
});
