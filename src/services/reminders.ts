import { format } from 'date-fns';

export const REMINDER_ENABLED_KEY = 'lifeos_reminder_enabled';
export const REMINDER_TIME_KEY = 'lifeos_reminder_time';
export const REMINDER_LAST_SENT_KEY = 'lifeos_reminder_last_sent';

export interface ReminderSettings {
  enabled: boolean;
  time: string;
}

export function getReminderSettings(): ReminderSettings {
  let enabled = false;
  try {
    const saved = localStorage.getItem(REMINDER_ENABLED_KEY);
    enabled = saved ? Boolean(JSON.parse(saved)) : false;
  } catch {
    enabled = false;
  }
  const time = localStorage.getItem(REMINDER_TIME_KEY) || '21:00';
  return { enabled, time };
}

export function saveReminderEnabled(enabled: boolean, now: Date = new Date()): void {
  localStorage.setItem(REMINDER_ENABLED_KEY, JSON.stringify(enabled));
  if (enabled) {
    const { time } = getReminderSettings();
    const currentHHmm = format(now, 'HH:mm');
    const todayKey = format(now, 'yyyy-MM-dd');
    if (currentHHmm > time) {
      localStorage.setItem(REMINDER_LAST_SENT_KEY, todayKey);
    }
  }
}

export function saveReminderTime(time: string, now: Date = new Date()): void {
  localStorage.setItem(REMINDER_TIME_KEY, time);
  const currentHHmm = format(now, 'HH:mm');
  const todayKey = format(now, 'yyyy-MM-dd');
  if (currentHHmm > time) {
    localStorage.setItem(REMINDER_LAST_SENT_KEY, todayKey);
  } else if (localStorage.getItem(REMINDER_LAST_SENT_KEY) === todayKey) {
    localStorage.removeItem(REMINDER_LAST_SENT_KEY);
  }
}

export function getNotificationPermissionStatus():
  NotificationPermission | 'unsupported' {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestReminderPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    if (Notification.permission === 'default') {
      return await Notification.requestPermission();
    }
    return Notification.permission;
  } catch {
    return 'denied';
  }
}

export function dispatchReminderNotification(
  title: string,
  body: string,
  onFallbackToast: (msg: string) => void,
): 'browser' | 'toast' {
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, { body, icon: '/favicon.png' });
      return 'browser';
    } catch {
      // Fall back to in-app toast if browser blocks Notification constructor (e.g. iframe)
    }
  }
  onFallbackToast(`${title} — ${body}`);
  return 'toast';
}

export function checkAndFireScheduledReminder(
  onFallbackToast: (msg: string) => void,
  now: Date = new Date(),
): boolean {
  const { enabled, time } = getReminderSettings();
  if (!enabled) return false;

  const currentHHmm = format(now, 'HH:mm');
  const todayKey = format(now, 'yyyy-MM-dd');

  if (currentHHmm < time) return false;

  const lastSent = localStorage.getItem(REMINDER_LAST_SENT_KEY);
  if (lastSent === todayKey) return false;

  localStorage.setItem(REMINDER_LAST_SENT_KEY, todayKey);
  dispatchReminderNotification(
    'Time to log!',
    'Capture your day in LifeOS.',
    onFallbackToast,
  );
  return true;
}
