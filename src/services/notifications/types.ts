import type { PlannedNotification } from '@/domain/notificationPlan';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export interface NotificationPermission {
  state: PermissionState;
  /** The system dialog can still be shown (otherwise only device settings help). */
  canAskAgain: boolean;
}

/**
 * Local notifications only: no push tokens, no servers. Everything the app
 * scheduled is replaced at once, so a schedule edit never leaves duplicates.
 */
export interface NotificationScheduler {
  /** `false` on the web. */
  supported: boolean;
  getPermission(): Promise<NotificationPermission>;
  requestPermission(): Promise<NotificationPermission>;
  /** Cancels everything scheduled before and schedules `plan`. */
  replaceAll(plan: readonly PlannedNotification[], options: { showDetails: boolean }): Promise<void>;
  cancelAll(): Promise<void>;
  /** Subscribes to taps on notifications; returns an unsubscribe function. */
  onOpen(listener: (url: string) => void): () => void;
}

export const unsupportedScheduler: NotificationScheduler = {
  supported: false,
  getPermission: async () => ({ state: 'denied', canAskAgain: false }),
  requestPermission: async () => ({ state: 'denied', canAskAgain: false }),
  replaceAll: async () => undefined,
  cancelAll: async () => undefined,
  onOpen: () => () => undefined,
};
