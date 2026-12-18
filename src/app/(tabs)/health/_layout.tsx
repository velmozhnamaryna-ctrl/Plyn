import { Stack } from 'expo-router';

import { TestDataGate } from '@/components/health/TestDataGate';
import { LaunchView } from '@/components/LaunchView';
import { releaseGates } from '@/config/releaseGates';
import { uk } from '@/i18n/uk';
import { tabRootOptions, tabStackScreenOptions } from '@/navigation/stackOptions';
import { useAppData } from '@/providers/AppDataProvider';
import { useHealthRetry, useHealthState } from '@/providers/HealthProvider';

export const unstable_settings = { anchor: 'index' };

const h = uk.myHealth;

/** «Моє здоров’я». Rendered once the section's records are loaded. */
export default function HealthStackLayout() {
  const state = useHealthState();
  const retry = useHealthRetry();
  const { state: app } = useAppData();
  if (state.status !== 'ready') return <LaunchView section={{ status: state.status, retry }} />;
  // Real data must not be entered into a build whose protection is unverified.
  const persistent = app.status === 'ready' && app.storage.mode === 'protected';
  if (persistent && !releaseGates.deviceProtectionVerified && !state.testDataAcknowledged) return <TestDataGate />;

  return (
    <Stack screenOptions={tabStackScreenOptions}>
      <Stack.Screen name="index" options={tabRootOptions} />
      <Stack.Screen name="emergency" options={{ title: h.emergency.screenTitle }} />
      <Stack.Screen name="summary" options={{ title: h.summary.title }} />
      <Stack.Screen name="stones/index" options={{ title: h.stones.title }} />
      <Stack.Screen name="stones/[id]" options={{ title: h.stones.form.titleEdit }} />
      <Stack.Screen name="stones/edit" options={{ title: h.stones.form.titleNew }} />
      <Stack.Screen name="stones/measurement" options={{ title: h.stones.measurement.titleNew }} />
      <Stack.Screen name="stones/map" options={{ title: h.map.title }} />
      <Stack.Screen name="examinations/index" options={{ title: h.examinations.title }} />
      <Stack.Screen name="examinations/[id]" options={{ title: h.examinations.form.titleEdit }} />
      <Stack.Screen name="examinations/edit" options={{ title: h.examinations.form.titleNew }} />
      <Stack.Screen name="labs/index" options={{ title: h.labs.title }} />
      <Stack.Screen name="labs/[id]" options={{ title: h.labs.indicatorForm.titleEdit }} />
      <Stack.Screen name="labs/result" options={{ title: h.labs.form.titleNew }} />
      <Stack.Screen name="labs/indicator" options={{ title: h.labs.indicatorForm.titleNew }} />
      <Stack.Screen name="symptoms/index" options={{ title: h.symptoms.title }} />
      <Stack.Screen name="symptoms/edit" options={{ title: h.symptoms.form.titleNew }} />
      <Stack.Screen name="treatment/index" options={{ title: h.treatment.title }} />
      <Stack.Screen name="treatment/procedure" options={{ title: h.treatment.form.titleNew }} />
    </Stack>
  );
}
