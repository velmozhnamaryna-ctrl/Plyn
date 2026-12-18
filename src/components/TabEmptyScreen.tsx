import type { ReactNode } from 'react';

import { EmptyState, Screen, ScreenHeader } from '@/components/ui';

interface TabEmptyScreenProps {
  title: string;
  subtitle?: string;
  emptyTitle: string;
  emptyDescription: string;
  icon: ReactNode;
  children?: ReactNode;
}

/** Root screen of a tab that has no content yet. */
export function TabEmptyScreen({
  title,
  subtitle,
  emptyTitle,
  emptyDescription,
  icon,
  children,
}: TabEmptyScreenProps) {
  return (
    <Screen>
      <ScreenHeader title={title} subtitle={subtitle} />
      <EmptyState icon={icon} title={emptyTitle} description={emptyDescription} />
      {children}
    </Screen>
  );
}
