import { router } from 'expo-router';
import { NotebookPen } from 'lucide-react-native';

import { TabEmptyScreen } from '@/components/TabEmptyScreen';
import { Button } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { colors } from '@/theme';

export default function HealthScreen() {
  return (
    <TabEmptyScreen
      title={uk.tabs.health}
      emptyTitle={uk.health.emptyTitle}
      emptyDescription={uk.health.emptyDescription}
      icon={<NotebookPen size={32} color={colors.primary} strokeWidth={1.75} />}
    >
      <Button label={uk.health.openProfile} variant="secondary" onPress={() => router.push('/profile')} fullWidth />
    </TabEmptyScreen>
  );
}
