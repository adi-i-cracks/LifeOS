import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { DatabaseProvider, useDatabase } from '@/context/DatabaseContext';
import {
  configureFonts,
  MD3DarkTheme,
  PaperProvider,
  Snackbar,
} from 'react-native-paper';
import { Fonts } from '@/constants/theme';
import * as Linking from 'expo-linking';
import { addLog, getTrackers } from '@/services/database';
import * as Notifications from 'expo-notifications';
import { registerForPushNotificationsAsync } from '@/services/notifications';

const paperTheme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#BB86FC',
    secondary: '#03DAC6',
    background: '#121212',
    surface: '#1E1E1E',
    onSurface: '#F2F0F7',
    onSurfaceVariant: '#B8B4C2',
    outline: '#8E8998',
    error: '#CF6679',
  },
  fonts: configureFonts({ config: { fontFamily: Fonts.rounded } }),
};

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

  const handleDeepLink = useCallback(
    async (url: string) => {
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
    },
    [db],
  );

  useEffect(() => {
    const subscription = Linking.addEventListener('url', (event) => {
      handleDeepLink(event.url);
    });

    // Check if app was opened via link
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink(url);
    });

    return () => subscription.remove();
  }, [handleDeepLink]);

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

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const style = document.createElement('style');
    style.setAttribute('data-lifeos-scrollbars', 'true');
    style.textContent = `
      :root {
        color-scheme: dark;
        scrollbar-color: #343434 #121212;
        scrollbar-width: thin;
      }
      *::-webkit-scrollbar { width: 10px; height: 10px; }
      *::-webkit-scrollbar-track { background: #121212; }
      *::-webkit-scrollbar-thumb {
        background: #303030;
        border: 2px solid #121212;
        border-radius: 8px;
      }
      *::-webkit-scrollbar-thumb:hover { background: #454545; }
    `;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  return (
    <DatabaseProvider>
      <PaperProvider theme={paperTheme}>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <DeepLinkHandler>
            <Stack screenOptions={{ headerTitleStyle: { fontFamily: Fonts.rounded } }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="trackers/create"
                options={{ presentation: 'modal', title: 'New Tracker' }}
              />
            </Stack>
          </DeepLinkHandler>
          <StatusBar style="auto" />
        </ThemeProvider>
      </PaperProvider>
    </DatabaseProvider>
  );
}
