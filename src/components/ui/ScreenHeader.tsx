import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './AppText';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
}

/** Large screen title, announced as a header by screen readers. */
export function ScreenHeader({ title, subtitle }: ScreenHeaderProps) {
  return (
    <View style={styles.container}>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      {subtitle ? (
        <AppText variant="callout" color="textMuted">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}

interface SectionTitleProps {
  children: string;
}

export function SectionTitle({ children }: SectionTitleProps) {
  return (
    <AppText variant="label" color="textMuted" accessibilityRole="header" style={styles.section}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
    marginBottom: spacing.xl,
  },
  section: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
});
