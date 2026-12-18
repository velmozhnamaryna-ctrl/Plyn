import { StyleSheet, View } from 'react-native';

import { DemoModeNotice } from '@/components/DemoModeNotice';
import { GoalsChoice } from '@/components/profile/GoalsChoice';
import { AppText, Screen } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { spacing } from '@/theme';

export default function GoalsScreen() {
  return (
    <Screen edges={[]}>
      <View style={styles.content}>
        <DemoModeNotice compact />
        <AppText variant="callout" color="textMuted">
          {uk.goalsScreen.description}
        </AppText>
        <GoalsChoice label={uk.goalsScreen.title} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.lg } });
