import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { DatabaseProvider, useDatabase } from '@/context/DatabaseContext';
import { PaperProvider, Snackbar } from 'react-native-paper';
import * as Linking from 'expo-linking';
import { addLog, getTrackers } from '@/services/database';
import * as Notifications from 'expo-notifications';
import { registerForPushNotificationsAsync } from '@/services/notifications';

// Set up notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
    priority: Notifications.AndroidNotificationPriority.MAX,
  }),
});

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

function DeepLinkHandler({ children }: { children: React.ReactNode }) {
  const { db } = useDatabase();
  const [snackbar, setSnackbar] = useState<{ visible: boolean; message: string }>({
    visible: false,
    message: '',
  });

  const handleDeepLink = async (url: string) => {
    if (!db) return;

    const { hostname, queryParams } = Linking.parse(url);

    if (hostname === 'log' && queryParams) {
      const trackerName = queryParams.tracker as string;
      const value = (queryParams.value as string) || '1';

      const trackers = await getTrackers(db);
      const tracker = trackers.find(
        (t) => t.name.toLowerCase() === trackerName?.toLowerCase(),
      );

      if (tracker) {
        const numValue = parseFloat(value); // Ensure it is a number

        await addLog(
          db,
          tracker.id,
          numValue,
          new Date(),
          tracker.type,
          'Logged via Shortcut', // Pass the note here
        );
        setSnackbar({ visible: true, message: `Successfully logged ${tracker.name}` });
      }
    }
  };

  useEffect(() => {
    const subscription = Linking.addEventListener('url', (event) => {
      handleDeepLink(event.url);
    });

    // Check if app was opened via link
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink(url);
    });

    return () => subscription.remove();
  }, [db]);

  return (
    <>
      {children}
      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ ...snackbar, visible: false })}
        duration={3000}
        style={{ marginBottom: 80 }}
      >
        {snackbar.message}
      </Snackbar>
    </>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
    // Initialize Notifications
    registerForPushNotificationsAsync().then(() => {
      console.log('Notification Channel Created');
    });

    SplashScreen.hideAsync();
  }, []);

  return (
    <DatabaseProvider>
      <PaperProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <DeepLinkHandler>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="trackers/create"
                options={{ presentation: 'modal', title: 'New Tracker' }}
              />
              <Stack.Screen name="+not-found" />
            </Stack>
          </DeepLinkHandler>
          <StatusBar style="auto" />
        </ThemeProvider>
      </PaperProvider>
    </DatabaseProvider>
  );
}
