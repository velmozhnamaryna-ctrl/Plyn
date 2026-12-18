import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, maxContentWidth, spacing } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  /**
   * Safe-area edges to pad. Tab screens use only `top` because the tab bar
   * already handles the bottom inset; screens with a navigation header use none.
   */
  edges?: Edge[];
  scroll?: boolean;
  /** Fixed area under the scroll view (for a primary action). */
  footer?: ReactNode;
}

/**
 * Standard screen container: safe area, keyboard avoidance, scrolling, and a
 * centered column with a max width for tablets.
 */
export function Screen({ children, edges = ['top'], scroll = true, footer }: ScreenProps) {
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      contentInsetAdjustmentBehavior="never"
    >
      <View style={[styles.column, styles.grow]}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[styles.scrollContent, styles.fill]}>
      <View style={[styles.column, styles.fill]}>{children}</View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={edges}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {body}
        {footer ? <View style={[styles.footer, styles.column]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  fill: {
    flex: 1,
  },
  grow: {
    flexGrow: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  column: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
});
