import { Stack } from 'expo-router';

import { tabRootOptions, tabStackScreenOptions } from '@/navigation/stackOptions';

export const unstable_settings = { anchor: 'index' };

export default function TabStackLayout() {
  return (
    <Stack screenOptions={tabStackScreenOptions}>
      <Stack.Screen name="index" options={tabRootOptions} />
    </Stack>
  );
}
