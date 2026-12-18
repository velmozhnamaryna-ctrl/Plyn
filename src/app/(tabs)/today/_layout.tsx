import { Stack } from 'expo-router';

import { uk } from '@/i18n/uk';
import { tabRootOptions, tabStackScreenOptions } from '@/navigation/stackOptions';

export const unstable_settings = { anchor: 'index' };

const t = uk.care;

export default function TodayStackLayout() {
  return (
    <Stack screenOptions={tabStackScreenOptions}>
      <Stack.Screen name="index" options={tabRootOptions} />
      <Stack.Screen name="water/index" options={{ title: t.water.historyScreen.title }} />
      <Stack.Screen name="water/day/[date]" options={{ title: t.water.historyScreen.daysTitle }} />
      <Stack.Screen name="water/entry" options={{ title: t.water.entryScreen.titleNew }} />
      <Stack.Screen name="water/quick" options={{ title: t.water.quickScreen.title }} />
      <Stack.Screen name="medications/index" options={{ title: t.medications.screenTitle }} />
      <Stack.Screen name="medications/edit" options={{ title: t.medications.form.titleNew }} />
      <Stack.Screen name="wellbeing" options={{ title: t.wellbeing.screenTitle }} />
      <Stack.Screen name="appointments/index" options={{ title: t.appointments.screenTitle }} />
      <Stack.Screen name="appointments/edit" options={{ title: t.appointments.form.titleNew }} />
      <Stack.Screen name="reminders" options={{ title: t.reminders.screenTitle }} />
      <Stack.Screen name="cards" options={{ title: t.cardsScreen.title }} />
    </Stack>
  );
}
