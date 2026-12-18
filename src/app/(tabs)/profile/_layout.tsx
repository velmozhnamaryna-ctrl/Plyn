import { Stack } from 'expo-router';

import { uk } from '@/i18n/uk';
import { tabRootOptions, tabStackScreenOptions } from '@/navigation/stackOptions';

export const unstable_settings = { anchor: 'index' };

export default function ProfileStackLayout() {
  return (
    <Stack screenOptions={tabStackScreenOptions}>
      <Stack.Screen name="index" options={tabRootOptions} />
      <Stack.Screen name="personal" options={{ title: uk.personal.title }} />
      <Stack.Screen name="history" options={{ title: uk.history.title }} />
      <Stack.Screen name="context" options={{ title: uk.context.title }} />
      <Stack.Screen name="goals" options={{ title: uk.goalsScreen.title }} />
      <Stack.Screen name="reminders" options={{ title: uk.care.reminders.screenTitle }} />
      <Stack.Screen name="home-cards" options={{ title: uk.care.cardsScreen.title }} />
      <Stack.Screen name="privacy" options={{ title: uk.privacy.title }} />
      <Stack.Screen name="about" options={{ title: uk.about.title }} />
      <Stack.Screen name="components" options={{ title: uk.demo.title }} />
    </Stack>
  );
}
