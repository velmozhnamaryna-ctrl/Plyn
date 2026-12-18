// Global test setup. Native Expo modules are mocked by the jest-expo preset.
// Notifications are replaced by an in-memory scheduler that tests can inspect.
jest.mock('@/services/notifications/expoScheduler', () =>
  jest.requireActual('./test/fakeNotifications').schedulerMock,
);
export {};
