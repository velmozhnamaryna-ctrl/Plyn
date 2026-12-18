/**
 * In-memory NotificationScheduler for integration tests: records what the
 * app schedules and lets tests control the permission state.
 * Use with:
 *   jest.mock('@/services/notifications/expoScheduler', () => jest.requireActual('./fakeNotifications').schedulerMock);
 */
import type { PlannedNotification } from '@/domain/notificationPlan';
import type { NotificationPermission, NotificationScheduler } from '@/services/notifications/types';

export interface FakeScheduler extends NotificationScheduler {
  permission: NotificationPermission;
  /** Answer of the system dialog. */
  grantOnRequest: boolean;
  requests: number;
  scheduled: PlannedNotification[];
  replaceCalls: number;
  cancelCalls: number;
  listeners: Set<(url: string) => void>;
  reset(): void;
}

export const fakeScheduler: FakeScheduler = {
  supported: true,
  permission: { state: 'undetermined', canAskAgain: true },
  grantOnRequest: true,
  requests: 0,
  scheduled: [],
  replaceCalls: 0,
  cancelCalls: 0,
  listeners: new Set(),
  async getPermission() {
    return { ...fakeScheduler.permission };
  },
  async requestPermission() {
    fakeScheduler.requests += 1;
    fakeScheduler.permission = fakeScheduler.grantOnRequest
      ? { state: 'granted', canAskAgain: true }
      : { state: 'denied', canAskAgain: false };
    return { ...fakeScheduler.permission };
  },
  async replaceAll(plan) {
    fakeScheduler.replaceCalls += 1;
    // Like the real scheduler: everything is cancelled, then the plan scheduled.
    fakeScheduler.scheduled = [...plan];
  },
  async cancelAll() {
    fakeScheduler.cancelCalls += 1;
    fakeScheduler.scheduled = [];
  },
  onOpen(listener) {
    fakeScheduler.listeners.add(listener);
    return () => fakeScheduler.listeners.delete(listener);
  },
  reset() {
    fakeScheduler.permission = { state: 'undetermined', canAskAgain: true };
    fakeScheduler.grantOnRequest = true;
    fakeScheduler.requests = 0;
    fakeScheduler.scheduled = [];
    fakeScheduler.replaceCalls = 0;
    fakeScheduler.cancelCalls = 0;
    fakeScheduler.listeners.clear();
  },
};

export const schedulerMock = { expoNotificationScheduler: fakeScheduler };
