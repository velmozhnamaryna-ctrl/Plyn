import { BookOpen } from 'lucide-react-native';

import { TabEmptyScreen } from '@/components/TabEmptyScreen';
import { uk } from '@/i18n/uk';
import { colors } from '@/theme';

export default function KnowledgeScreen() {
  return (
    <TabEmptyScreen
      title={uk.tabs.knowledge}
      emptyTitle={uk.knowledge.emptyTitle}
      emptyDescription={uk.knowledge.emptyDescription}
      icon={<BookOpen size={32} color={colors.primary} strokeWidth={1.75} />}
    />
  );
}
