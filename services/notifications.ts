import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import * as Device from 'expo-device';

export async function registerForPushNotificationsAsync() {
  if (!Device.isDevice) {
    console.log('Must use physical device for push notifications');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('Failed to get push token for push notification!');
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Daily Reminders',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  return finalStatus;
}

export async function scheduleDailyReminder(hour: number, minute: number) {
  // 1. Cancel old ones first to avoid duplicates
  await Notifications.cancelAllScheduledNotificationsAsync();

  // 2. Schedule new one
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Time to log!",
      body: "Capture your day in LifeOS.",
      sound: true,
      priority: Notifications.AndroidNotificationPriority.HIGH,
    },
    trigger: {
      hour: hour,
      minute: minute,
      repeats: true,
    } as any, // <--- This 'as any' fixes the TypeScript error
  });

  return id;
}

export async function cancelReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
