import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { openAppDatabase } from '@/data/db/appDatabase';
import { expoMedicalDeps } from '@/data/secure/expoMedicalDeps';
import { AppDataProvider } from '@/providers/AppDataProvider';
import { CareProvider } from '@/providers/CareProvider';
import { publicFoodCatalog } from '@/content/food/publicCatalog';
import { HealthProvider } from '@/providers/HealthProvider';
import { NutritionProvider } from '@/providers/NutritionProvider';
import { expoNotificationScheduler } from '@/services/notifications/expoScheduler';
import { colors } from '@/theme';

// The native splash hides as soon as the first frame renders; the JS launch
// screen (src/app/index.tsx) shows the same logo while storage initializes.
if (Constants.executionEnvironment !== ExecutionEnvironment.StoreClient) {
  // Not supported in Expo Go.
  SplashScreen.setOptions({ duration: 300, fade: true });
}

/**
 * Access rules live in the group layouts: (onboarding) is shown until the
 * welcome screen is completed, (tabs) only afterwards. Both render the launch
 * view while storage is opening, so deep links are not lost on cold start.
 */
const cancelReminders = () => expoNotificationScheduler.cancelAll();

function RootNavigator() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="(onboarding)" options={{ animation: 'fade' }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppDataProvider openDatabase={openAppDatabase} medicalDeps={expoMedicalDeps} onPersonalDataDeleted={cancelReminders}>
        <CareProvider notifications={expoNotificationScheduler}>
          <HealthProvider>
            <NutritionProvider catalog={publicFoodCatalog}>
              <StatusBar style="dark" />
              <RootNavigator />
            </NutritionProvider>
          </HealthProvider>
        </CareProvider>
      </AppDataProvider>
    </SafeAreaProvider>
  );
}
