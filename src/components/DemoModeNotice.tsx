import { Notice } from '@/components/ui';
import { uk } from '@/i18n/uk';
import { useAppData } from '@/providers/AppDataProvider';

/** Shown wherever medical data is entered while protected storage is unavailable. */
export function DemoModeNotice({ compact = false }: { compact?: boolean }) {
  const { state } = useAppData();
  if (state.status !== 'ready' || state.storage.mode !== 'demo') return null;
  const reason = state.storage.demoReason ? uk.demoMode.reasons[state.storage.demoReason] : undefined;
  return (
    <Notice tone="demo" title={uk.demoMode.title}>
      {compact || !reason ? uk.demoMode.message : `${uk.demoMode.message} ${reason}`}
    </Notice>
  );
}
