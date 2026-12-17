// Local reminders on iOS / Android. The device keeps at most 64 pending on iOS,
// so we always hold the next 60 doses and re-plan on every open and every change.
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { planReminders, type TimelineRow } from '../domain/schedule';
import type { Medication } from '../domain/types';
import { t } from '../i18n/ar';

const CATEGORY = 'dose';
const CHANNEL = 'doses';
const SNOOZE_MIN = 10;
const KEEP_ALIVE_AFTER_MS = 30 * 60_000;

export async function setupReminders(onTake: (scheduleId: string, scheduledAt: number, medicationId: string, qty: number) => void): Promise<() => void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'مواعيد الأدوية', importance: Notifications.AndroidImportance.HIGH });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: 'take', buttonTitle: t.dose.take, options: { opensAppToForeground: false } },
    { identifier: 'snooze', buttonTitle: t.dose.snooze, options: { opensAppToForeground: false } },
  ]);
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) await Notifications.requestPermissionsAsync();

  const sub = Notifications.addNotificationResponseReceivedListener(async (res) => {
    const d = res.notification.request.content.data as { scheduleId?: string; scheduledAt?: number; medicationId?: string; qty?: number };
    if (!d.scheduleId || !d.scheduledAt || !d.medicationId) return;
    if (res.actionIdentifier === 'take') onTake(d.scheduleId, d.scheduledAt, d.medicationId, d.qty ?? 1);
    else if (res.actionIdentifier === 'snooze') {
      const c = res.notification.request.content;
      await Notifications.scheduleNotificationAsync({
        content: { title: c.title ?? '', body: c.body ?? '', data: d, categoryIdentifier: CATEGORY, sound: 'default' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: Date.now() + SNOOZE_MIN * 60_000, channelId: CHANNEL },
      });
    } else if (res.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
      router.push({ pathname: '/dose/[key]', params: { key: `${d.scheduleId}@${d.scheduledAt}` } });
    }
  });
  return () => sub.remove();
}

export async function replanReminders(rows: TimelineRow[], meds: Map<string, Medication>, _tz: string): Promise<number> {
  const plan = planReminders(rows, Date.now());
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of plan) {
    const med = meds.get(r.medicationId);
    if (!med || !r.occurrence) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: t.reminder.title(med.name),
        body: t.reminder.body(t.dose.qty(r.occurrence.qty)),
        data: { scheduleId: r.occurrence.scheduleId, scheduledAt: r.occurrence.scheduledAt, medicationId: r.medicationId, qty: r.occurrence.qty },
        categoryIdentifier: CATEGORY,
        sound: 'default',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  }
  // Reminders are planned only a week ahead (and iOS holds at most 64). If the app is not opened
  // by then they would stop without a word, so the last one asks to open the app, which re-plans.
  if (plan.length) {
    await Notifications.scheduleNotificationAsync({
      content: { title: t.reminder.keepAliveTitle, body: t.reminder.keepAliveBody, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: plan[plan.length - 1].at + KEEP_ALIVE_AFTER_MS, channelId: CHANNEL },
    });
  }
  return plan.length;
}
