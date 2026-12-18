import { router } from 'expo-router';
import { BookOpen, CircleUser, Gem, Salad, Stethoscope } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { AppointmentsCard } from '@/components/care/AppointmentsCard';
import { CardHeader } from '@/components/care/CardHeader';
import { HydrationCard } from '@/components/care/HydrationCard';
import { MedicationsCard } from '@/components/care/MedicationsCard';
import { RemindersCard } from '@/components/care/RemindersCard';
import { WellbeingCard } from '@/components/care/WellbeingCard';
import { AppText, Button, Card } from '@/components/ui';
import type { HomeCardState, Personalization } from '@/domain/personalization';
import { uk } from '@/i18n/uk';
import { colors, spacing } from '@/theme';
import type { MedicalProfile } from '@/types/profile';

interface HomeCardProps {
  card: HomeCardState;
  profile: MedicalProfile;
  personalization: Personalization;
}

const icon = (Icon: typeof Gem) => <Icon size={20} color={colors.primary} />;

export function HomeCard({ card, profile, personalization }: HomeCardProps) {
  const title = uk.care.cards[card.id].title;
  switch (card.id) {
    case 'hydration':
      return <HydrationCard />;
    case 'medications':
      return <MedicationsCard />;
    case 'wellbeing':
      return <WellbeingCard />;
    case 'appointments':
      return <AppointmentsCard />;
    case 'reminders':
      return <RemindersCard />;
    case 'doctor-recommendations':
      return (
        <Card tone="accent" style={styles.card}>
          <CardHeader icon={icon(Stethoscope)} title={title} />
          <AppText variant="body">{profile.context.doctorRecommendations}</AppText>
          <AppText variant="caption" color="textMuted">
            {uk.app.doctorPriority}
          </AppText>
        </Card>
      );
    case 'complete-profile':
      return (
        <Card style={styles.card}>
          <CardHeader icon={icon(CircleUser)} title={title} />
          <AppText variant="callout" color="textMuted">
            {uk.today.descriptions['complete-profile']}
          </AppText>
          <Button label={uk.today.openProfile} variant="secondary" onPress={() => router.push('/profile')} />
        </Card>
      );
    case 'stone-topics':
      return (
        <Card style={styles.card}>
          <CardHeader icon={icon(Gem)} title={title} />
          {personalization.stoneTypes.map(({ type, confirmed }) => (
            <AppText key={type} variant="callout">
              {`${uk.options.stoneTypes[type]} — ${confirmed ? uk.today.confirmedLabel : uk.today.unconfirmedLabel}`}
            </AppText>
          ))}
          <AppText variant="caption" color="textMuted">
            {uk.today.descriptions['stone-topics']}
          </AppText>
        </Card>
      );
    case 'nutrition':
    case 'learning':
      return (
        <Card style={styles.card}>
          <CardHeader icon={icon(card.id === 'nutrition' ? Salad : BookOpen)} title={title} />
          <AppText variant="callout" color="textMuted">
            {uk.today.descriptions[card.id]}
          </AppText>
        </Card>
      );
  }
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
