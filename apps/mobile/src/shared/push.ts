import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform } from 'react-native';
import { z } from 'zod';
import { announcementsActions } from '../features/announcements/data/announcementsStore';
import { sessionActions } from '../features/auth/data/session';
import { notificationsActions } from '../features/notifications/data/notificationsStore';
import { apiRequest } from './api';

const pushData = z.object({ type: z.string().max(30), targetId: z.string().max(64).optional() });

/** While the app is open, still show the banner (the system would hide it otherwise). */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Android channels, named in the app language; people can mute each one in system settings. */
async function createChannels(names: { announcements: string; general: string }) {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('announcements', {
    name: names.announcements,
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: '#8A1538',
  });
  await Notifications.setNotificationChannelAsync('default', {
    name: names.general,
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** Asks once for permission, then tells the server where to send this phone's pushes. */
async function register(language: string, token?: string) {
  const current = await Notifications.getPermissionsAsync();
  const allowed =
    current.granted ||
    (current.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
  if (!allowed) return;
  const fcmToken = token ?? (await Notifications.getDevicePushTokenAsync()).data;
  if (typeof fcmToken !== 'string') return;
  await apiRequest(
    'PUT',
    '/me/devices/current/push',
    z.unknown(),
    {
      token: fcmToken,
      language: language.startsWith('ar') ? 'ar' : 'en',
    },
    { background: true },
  );
}

function open(response: Notifications.NotificationResponse) {
  const data = pushData.safeParse(response.notification.request.content.data);
  if (!data.success) return;
  if (data.data.type === 'waterReminder') {
    router.push('/water');
  } else if (data.data.type === 'calorieReminder') {
    router.push('/calories');
  } else if (data.data.type === 'announcement' && data.data.targetId) {
    router.push({ pathname: '/notifications', params: { announcement: data.data.targetId } });
  } else {
    router.push('/notifications');
  }
}

/** Mounted while signed in: registers for push and opens what a tapped push is about. */
export function usePush() {
  const { t, i18n } = useTranslation();
  const language = i18n.language;

  useEffect(() => {
    void createChannels({
      announcements: t('push.channels.announcements'),
      general: t('push.channels.general'),
    });
    // Let the splash and first screens settle, and Health Connect setup finish, before asking.
    let timer: ReturnType<typeof setTimeout>;
    const tryRegister = () => {
      const setup = sessionActions.healthSetup();
      if (AppState.currentState !== 'active' || setup === 'fresh' || setup === 'asking') {
        timer = setTimeout(tryRegister, 1500);
        return;
      }
      register(language).catch(() => undefined);
    };
    timer = setTimeout(tryRegister, 2500);
    const tokenChanged = Notifications.addPushTokenListener((next) => {
      if (typeof next.data === 'string') register(language, next.data).catch(() => undefined);
    });
    return () => {
      clearTimeout(timer);
      tokenChanged.remove();
    };
  }, [language, t]);

  useEffect(() => {
    // A push that arrives while the app is open: refresh what it is about.
    const received = Notifications.addNotificationReceivedListener((notification) => {
      const data = pushData.safeParse(notification.request.content.data);
      // Water and meal reminders are scheduled on the phone; nothing new on the server.
      if (data.success && data.data.type.endsWith('Reminder')) return;
      if (data.success && data.data.type === 'announcement') void announcementsActions.load();
      void notificationsActions.load(true);
    });
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    // The app was opened by tapping a push while it was closed.
    // Wait a moment so navigation is ready before moving to the screen.
    const launch = Notifications.getLastNotificationResponse();
    const launchTimer = launch
      ? setTimeout(() => {
          open(launch);
          Notifications.clearLastNotificationResponse();
        }, 600)
      : undefined;
    return () => {
      clearTimeout(launchTimer);
      received.remove();
      tapped.remove();
    };
  }, []);
}

/** Renders nothing; exists so the hook runs only while signed in. */
export function PushBridge() {
  usePush();
  return null;
}
