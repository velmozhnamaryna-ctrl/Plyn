import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { WaterDayView } from '@/components/care/WaterDayView';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { AppText, Screen } from '@/components/ui';
import { capitalize, formatLocalDateLong } from '@/domain/date';
import { isLocalDate } from '@/domain/localDate';
import { uk } from '@/i18n/uk';
import { spacing } from '@/theme';

export default function WaterDayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  if (!isLocalDate(date)) {
    return (
      <Screen edges={[]}>
        <AppText variant="body">{uk.notFound.message}</AppText>
      </Screen>
    );
  }
  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: capitalize(formatLocalDateLong(date)) }} />
      <View style={styles.content}>
        <DemoModeNotice compact />
        <WaterDayView date={date} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.lg } });
