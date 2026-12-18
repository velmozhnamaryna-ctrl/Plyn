import { router } from 'expo-router';
import { LayoutList } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { greetingFor } from '@/components/care/format';
import { DemoModeNotice } from '@/components/DemoModeNotice';
import { HomeCard } from '@/components/HomeCard';
import { AppText, Button, ErrorMessage, Notice, Screen, ScreenHeader } from '@/components/ui';
import { capitalize, formatLocalDateLong } from '@/domain/date';
import { buildPersonalization } from '@/domain/personalization';
import { uk } from '@/i18n/uk';
import { useReadyData } from '@/providers/AppDataProvider';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing } from '@/theme';

export default function TodayScreen() {
  const { profile } = useReadyData();
  const { dashboard, today, now, saveFailed } = useCare();
  const personalization = useMemo(() => buildPersonalization(profile, dashboard), [profile, dashboard]);
  const visibleCards = personalization.cards.filter((card) => card.visible);
  const hour = Number(now().time.slice(0, 2));

  return (
    <Screen>
      <ScreenHeader title={greetingFor(hour, profile.personal.name)} subtitle={capitalize(formatLocalDateLong(today))} />
      <View style={styles.stack}>
        <DemoModeNotice compact />
        {saveFailed ? <ErrorMessage message={uk.care.saveError} /> : null}
        {personalization.mode === 'general' ? (
          <AppText variant="callout" color="textMuted">
            {uk.today.generalMode}
          </AppText>
        ) : null}

        {visibleCards.length === 0 ? (
          <AppText variant="callout" color="textMuted">
            {uk.today.allHidden}
          </AppText>
        ) : (
          visibleCards.map((card) => (
            <HomeCard key={card.id} card={card} profile={profile} personalization={personalization} />
          ))
        )}

        <Button
          label={uk.care.customize}
          variant="ghost"
          icon={<LayoutList size={18} color={colors.primary} />}
          onPress={() => router.push('/today/cards')}
        />
        <Notice>{uk.app.disclaimer}</Notice>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
});
