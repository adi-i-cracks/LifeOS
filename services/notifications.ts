import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform, Alert } from 'react-native';

export async function registerForPushNotificationsAsync() {
  if (Platform.OS === 'android') {
    // 1. Create the Channel (CRITICAL)
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Daily Reminders',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });

    // 2. Android 13+ (API level 33) explicit permission request
    if (Device.platformApiLevel !== null && Device.platformApiLevel >= 33) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Please enable notifications in Settings to use Reminders.',
        );
        return 'denied';
      }
      return finalStatus;
    }
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    return finalStatus;
  } else {
    // For simulator testing, pretend it's granted
    return 'granted';
  }
}

export async function scheduleDailyReminder(hour: number, minute: number) {
  // 1. Cancel old ones
  await Notifications.cancelAllScheduledNotificationsAsync();

  // 2. Schedule new one with Explicit DAILY type
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Time to log!',
      body: 'Capture your day in LifeOS.',
      sound: true,
      priority: Notifications.AndroidNotificationPriority.HIGH,
    },
    trigger: {
      // Explicitly tell Android this is a Daily trigger
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: hour,
      minute: minute,
    },
  });

  return id;
}

export async function cancelReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
