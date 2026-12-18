import type { NativeStackNavigationOptions } from 'expo-router';

import { uk } from '@/i18n/uk';
import { colors, typography } from '@/theme';

/** Shared options for the per-tab stacks. Root screens of each tab hide the header. */
export const tabStackScreenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.primary,
  headerTitleStyle: { color: colors.text, fontSize: typography.bodyStrong.fontSize, fontWeight: '600' },
  headerShadowVisible: false,
  headerBackTitle: uk.common.back,
  contentStyle: { backgroundColor: colors.background },
};

export const tabRootOptions: NativeStackNavigationOptions = { headerShown: false };
