import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const REMINDER_ID = 'gy-daily-reminder';

export type ReminderResult = 'scheduled' | 'denied' | 'unsupported' | 'cancelled';

/**
 * Reminders are opt-in. The OS permission prompt is only triggered from here, after the user
 * has chosen a time. Copy is an invitation, never a streak warning.
 */
export async function scheduleDailyReminder(hour: number, minute: number, lang: 'en' | 'hi'): Promise<ReminderResult> {
  if (Platform.OS === 'web') return 'unsupported';
  try {
    const perm = await Notifications.getPermissionsAsync();
    let granted = perm.granted;
    if (!granted && perm.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return 'denied';
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: {
        title: lang === 'hi' ? 'आपकी यात्रा यहीं है' : 'Your Yatra is here',
        body: lang === 'hi' ? 'एक छोटा श्लोक, एक विचार। जब आप तैयार हों।' : 'One short shlok, one idea. Whenever you’re ready.',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
    });
    return 'scheduled';
  } catch {
    return 'unsupported';
  }
}

export async function cancelDailyReminder(): Promise<ReminderResult> {
  if (Platform.OS === 'web') return 'cancelled';
  try {
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
  } catch {
    /* nothing scheduled */
  }
  return 'cancelled';
}
