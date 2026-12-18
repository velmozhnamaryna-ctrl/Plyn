import { Notice } from '@/components/ui';
import { releaseGates } from '@/config/releaseGates';
import { uk } from '@/i18n/uk';
import { useAppData } from '@/providers/AppDataProvider';

/**
 * Shown wherever medical data is entered: in demo mode (nothing is kept) and,
 * until the protection is verified on devices, in protected mode too (enter
 * made-up data only). It cannot be dismissed.
 */
export function DemoModeNotice({ compact = false }: { compact?: boolean }) {
  const { state } = useAppData();
  if (state.status !== 'ready') return null;
  if (state.storage.mode !== 'demo') {
    if (releaseGates.deviceProtectionVerified) return null;
    return (
      <Notice tone="demo" title={uk.testBuild.title}>
        {uk.testBuild.message}
      </Notice>
    );
  }
  const reason = state.storage.demoReason ? uk.demoMode.reasons[state.storage.demoReason] : undefined;
  return (
    <Notice tone="demo" title={uk.demoMode.title}>
      {compact || !reason ? uk.demoMode.message : `${uk.demoMode.message} ${reason}`}
    </Notice>
  );
}
