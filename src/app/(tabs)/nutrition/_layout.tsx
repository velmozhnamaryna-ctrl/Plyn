import { Stack } from 'expo-router';

import { LaunchView } from '@/components/LaunchView';
import { uk } from '@/i18n/uk';
import { tabRootOptions, tabStackScreenOptions } from '@/navigation/stackOptions';
import { useNutritionRetry, useNutritionStatus } from '@/providers/NutritionProvider';

export const unstable_settings = { anchor: 'index' };

const n = uk.nutrition;

/** «Харчування». Rendered once the saved and recent lists are loaded. */
export default function NutritionStackLayout() {
  const status = useNutritionStatus();
  const retry = useNutritionRetry();
  if (status !== 'ready') return <LaunchView section={{ status, retry }} />;
  return (
    <Stack screenOptions={tabStackScreenOptions}>
      <Stack.Screen name="index" options={tabRootOptions} />
      <Stack.Screen name="catalog" options={{ title: n.catalog.title }} />
      <Stack.Screen name="food/[id]" options={{ title: n.title }} />
      <Stack.Screen name="observation" options={{ title: n.observation.title }} />
      <Stack.Screen name="sources" options={{ title: n.sources.title }} />
    </Stack>
  );
}
