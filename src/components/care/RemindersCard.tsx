import { router } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { AppText, Button, Card } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useCare } from '@/providers/CareProvider';
import { colors, spacing } from '@/theme';

import { CardHeader } from './CardHeader';

const t = uk.care.reminders;

/** Reminder centre: what is on, and whether notifications can be delivered. */
export function RemindersCard() {
  const { reminders, notifications } = useCare();
  const enabled = (['hydration', 'medications', 'appointments'] as const).filter((k) => reminders[k].enabled);

  let status: string | null = null;
  if (enabled.length > 0) {
    if (!notifications.supported) status = t.unsupported;
    else if (notifications.status === 'no-permission') status = t.noPermission;
    else if (notifications.status === 'failed') status = t.failed;
    else if (notifications.status === 'scheduled') status = t.scheduled(notifications.scheduledCount);
  }

  return (
    <Card style={styles.card}>
      <CardHeader icon={<Bell size={20} color={colors.primary} />} title={t.title} />
      <AppText variant="callout" color={enabled.length > 0 ? 'text' : 'textMuted'}>
        {enabled.length > 0 ? t.on(enabled.map((k) => t.kinds[k]).join(', ')) : t.off}
      </AppText>
      {status ? (
        <AppText variant="caption" color="textMuted">
          {status}
        </AppText>
      ) : null}
      <Button label={t.setup} variant="secondary" onPress={() => router.push('/today/reminders')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
