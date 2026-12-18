/**
 * expo-notifications implementation. Only local notifications are used:
 * no push token is ever requested and remote notifications are disabled in
 * the config plugin.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import type { PlannedTrigger } from '@/domain/notificationPlan';

import { unsupportedScheduler, type NotificationPermission, type NotificationScheduler } from './types';

const CHANNEL_ID = 'reminders';

function toPermission(response: Notifications.NotificationPermissionsStatus): NotificationPermission {
  const iosStatus = response.ios?.status;
  const granted =
    response.granted ||
    iosStatus === IosAuthorizationStatus.PROVISIONAL ||
    iosStatus === IosAuthorizationStatus.EPHEMERAL;
  return {
    state: granted ? 'granted' : response.status === 'undetermined' ? 'undetermined' : 'denied',
    canAskAgain: response.canAskAgain,
  };
}

function toTrigger(trigger: PlannedTrigger): Notifications.NotificationTriggerInput {
  const channelId = Platform.OS === 'android' ? CHANNEL_ID : undefined;
  switch (trigger.type) {
    case 'daily':
      return { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: trigger.hour, minute: trigger.minute, channelId };
    case 'weekly':
      return {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        // expo: 1 = Sunday; ours: 1 = Monday … 7 = Sunday.
        weekday: (trigger.weekday % 7) + 1,
        hour: trigger.hour,
        minute: trigger.minute,
        channelId,
      };
    case 'date':
      return { type: Notifications.SchedulableTriggerInputTypes.DATE, date: trigger.at, channelId };
  }
}

function createExpoScheduler(): NotificationScheduler {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  return {
    supported: true,
    getPermission: async () => toPermission(await Notifications.getPermissionsAsync()),
    requestPermission: async () =>
      toPermission(
        await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        }),
      ),
    async replaceAll(plan, { showDetails }) {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Нагадування',
          importance: AndroidImportance.DEFAULT,
          lockscreenVisibility: showDetails
            ? AndroidNotificationVisibility.PUBLIC
            : AndroidNotificationVisibility.PRIVATE,
        });
      }
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const item of plan) {
        await Notifications.scheduleNotificationAsync({
          identifier: item.id,
          content: { title: item.title, body: item.body, data: { url: item.url }, sound: 'default' },
          trigger: toTrigger(item.trigger),
        });
      }
    },
    cancelAll: () => Notifications.cancelAllScheduledNotificationsAsync(),
    onOpen(listener) {
      const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        const url = response.notification.request.content.data?.url;
        if (typeof url === 'string' && url.startsWith('/')) listener(url);
      });
      return () => subscription.remove();
    },
  };
}

export const expoNotificationScheduler: NotificationScheduler =
  Platform.OS === 'web' ? unsupportedScheduler : createExpoScheduler();
