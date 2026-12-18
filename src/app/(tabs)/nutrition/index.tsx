import { Salad } from 'lucide-react-native';

import { TabEmptyScreen } from '@/components/TabEmptyScreen';
import { uk } from '@/i18n/uk';
import { colors } from '@/theme';

export default function NutritionScreen() {
  return (
    <TabEmptyScreen
      title={uk.tabs.nutrition}
      emptyTitle={uk.nutrition.emptyTitle}
      emptyDescription={uk.nutrition.emptyDescription}
      icon={<Salad size={32} color={colors.primary} strokeWidth={1.75} />}
    />
  );
}
