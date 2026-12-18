import { router } from 'expo-router';

import { Button, EmptyState, Screen } from '@/components/ui';
import { uk } from '@/i18n/uk';

export default function NotFoundScreen() {
  return (
    <Screen edges={['top', 'bottom']}>
      <EmptyState
        title={uk.notFound.title}
        description={uk.notFound.message}
        action={<Button label={uk.notFound.goHome} onPress={() => router.replace('/')} />}
      />
    </Screen>
  );
}
