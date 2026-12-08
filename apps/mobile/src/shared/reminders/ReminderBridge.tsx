import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { useCaloriesState } from '../../features/calories/data/caloriesStore';
import { totalMl } from '../../features/water/data';
import { useWaterState } from '../../features/water/data/waterStore';
import { cancelAllReminders, planReminders } from './scheduler';

/**
 * Mounted while signed in. Keeps the phone's scheduled water and meal reminders in step with
 * the settings, today's progress and the app language. Signing out clears them.
 */
export function ReminderBridge() {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const water = useWaterState().data;
  const calories = useCaloriesState().data;
  // Coming back to the app plans again: notification permission or the date may have changed.
  const [wake, setWake] = useState(0);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setWake((n) => n + 1));
    return () => sub.remove();
  }, []);

  useEffect(() => () => void cancelAllReminders(), []);

  const waterOn = water?.settings.reminders ?? null;
  const waterTimes = water?.settings.reminderTimes.join(',') ?? '';
  const waterDay = water?.date ?? null;
  const waterMet = water ? totalMl(water.entries) >= water.settings.goalMl : false;

  useEffect(() => {
    if (waterOn === null || !waterDay) return;
    void planReminders('water', {
      enabled: waterOn,
      times: waterTimes ? waterTimes.split(',') : [],
      today: waterDay,
      skipToday: waterMet,
      title: t('reminders.water.title'),
      body: t('reminders.water.body'),
      channelName: t('push.channels.reminders'),
    });
  }, [waterOn, waterTimes, waterDay, waterMet, language, wake, t]);

  const caloriesOn = calories?.settings.reminders ?? null;
  const caloriesTimes = calories?.settings.reminderTimes.join(',') ?? '';
  const caloriesDay = calories?.date ?? null;

  useEffect(() => {
    if (caloriesOn === null || !caloriesDay) return;
    void planReminders('calories', {
      enabled: caloriesOn,
      times: caloriesTimes ? caloriesTimes.split(',') : [],
      today: caloriesDay,
      skipToday: false,
      title: t('reminders.calories.title'),
      body: t('reminders.calories.body'),
      channelName: t('push.channels.reminders'),
    });
  }, [caloriesOn, caloriesTimes, caloriesDay, language, wake, t]);

  return null;
}
