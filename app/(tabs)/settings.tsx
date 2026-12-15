import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  Alert,
  Platform,
  TouchableOpacity,
} from 'react-native';
import {
  Text,
  List,
  Surface,
  Divider,
  useTheme,
  Switch,
  IconButton,
} from 'react-native-paper';
import { useDatabase } from '@/context/DatabaseContext';
import {
  exportData,
  importData,
  clearAllData,
  getArchivedTrackers,
  restoreTracker,
  deleteTracker,
  Tracker,
} from '@/services/database';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  scheduleDailyReminder,
  cancelReminders,
  registerForPushNotificationsAsync,
} from '@/services/notifications';
import { useRouter, useFocusEffect } from 'expo-router';

const REMINDER_ENABLED_KEY = 'reminder_enabled';
const REMINDER_TIME_KEY = 'reminder_time';

export default function SettingsScreen() {
  const { db } = useDatabase();
  const theme = useTheme();
  const router = useRouter();

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState(
    new Date(new Date().setHours(21, 0, 0, 0)),
  );
  const [showPicker, setShowPicker] = useState(false);
  const [archivedTrackers, setArchivedTrackers] = useState<Tracker[]>([]);

  const loadArchived = useCallback(async () => {
    if (!db) return;
    const list = await getArchivedTrackers(db);
    setArchivedTrackers(list);
  }, [db]);

  useEffect(() => {
    loadSettings();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadArchived();
    }, [loadArchived]),
  );

  const loadSettings = async () => {
    try {
      const enabled = await AsyncStorage.getItem(REMINDER_ENABLED_KEY);
      const time = await AsyncStorage.getItem(REMINDER_TIME_KEY);

      if (enabled !== null) {
        setReminderEnabled(JSON.parse(enabled));
      }
      if (time !== null) {
        setReminderTime(new Date(time));
      }
    } catch (e) {
      console.error('Failed to load settings', e);
    }
  };

  const handleToggleReminder = async (value: boolean) => {
    setReminderEnabled(value);
    await AsyncStorage.setItem(REMINDER_ENABLED_KEY, JSON.stringify(value));

    if (value) {
      const status = await registerForPushNotificationsAsync();
      if (status === 'granted') {
        await scheduleDailyReminder(reminderTime.getHours(), reminderTime.getMinutes());
      } else {
        setReminderEnabled(false);
        await AsyncStorage.setItem(REMINDER_ENABLED_KEY, JSON.stringify(false));
      }
    } else {
      await cancelReminders();
    }
  };

  const showTroubleshootAlert = () => {
    Alert.alert(
      'Notification Troubleshooting',
      'If you are not receiving notifications (especially on Xiaomi/Samsung/Huawei devices), please try the following:\n\n1. Go to App Info.\n2. Enable "Autostart".\n3. Set Battery Saver to "No Restrictions".',
      [{ text: 'Got it' }],
    );
  };

  const handleSendTestNotification = async () => {
    try {
      const permission = await registerForPushNotificationsAsync();
      if (permission !== 'granted') return;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'LifeOS Reminder Test',
          body: 'Your daily reminder notifications are active.',
        },
        trigger: null,
      });
      Alert.alert('Test sent', 'A LifeOS test notification was scheduled.');
    } catch (error) {
      console.error('Failed to send test notification:', error);
      Alert.alert('Unable to send test', 'Check notification permissions and try again.');
    }
  };

  const onTimeChange = async (event: any, selectedDate?: Date) => {
    setShowPicker(Platform.OS === 'ios');
    if (selectedDate) {
      setReminderTime(selectedDate);
      await AsyncStorage.setItem(REMINDER_TIME_KEY, selectedDate.toISOString());
      if (reminderEnabled) {
        await scheduleDailyReminder(selectedDate.getHours(), selectedDate.getMinutes());
      }
    }
  };

  const handleExport = async () => {
    if (!db) return;
    await exportData(db);
  };

  const handleImport = async () => {
    if (!db) return;
    await importData(db);
  };

  const handleClearData = async () => {
    if (!db) return;
    await clearAllData(db);
  };

  const handleRestoreTracker = async (id: number) => {
    if (!db) return;
    await restoreTracker(db, id);
    await loadArchived();
  };

  const handleDeleteArchived = (tracker: Tracker) => {
    if (!db) return;
    Alert.alert('Delete Permanently', `Delete "${tracker.name}" and all of its logs?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTracker(db, tracker.id);
          await loadArchived();
        },
      },
    ]);
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: '#121212' }]}>
      <View style={styles.section}>
        <Text variant="labelLarge" style={styles.sectionLabel}>
          NOTIFICATIONS
        </Text>
        <Surface style={styles.card} elevation={1}>
          <List.Item
            title="Daily Reminder"
            description="Get notified to log your day"
            left={(props) => <List.Icon {...props} icon="bell-outline" />}
            right={() => (
              <Switch
                value={reminderEnabled}
                onValueChange={handleToggleReminder}
                color={theme.colors.primary}
              />
            )}
          />
          {reminderEnabled && (
            <>
              <Divider style={styles.divider} />
              <List.Item
                title="Reminder Time"
                description={reminderTime.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                left={(props) => <List.Icon {...props} icon="clock-outline" />}
                onPress={() => setShowPicker(true)}
              />
            </>
          )}
          <Divider style={styles.divider} />
          <List.Item
            title="Send Test Notification"
            description="Check that notifications are enabled"
            left={(props) => <List.Icon {...props} icon="bell-check-outline" />}
            onPress={handleSendTestNotification}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          <Divider style={styles.divider} />
          <TouchableOpacity onPress={showTroubleshootAlert}>
            <Text style={styles.troubleshootText}>Not working?</Text>
          </TouchableOpacity>
        </Surface>
      </View>

      {showPicker && (
        <DateTimePicker
          value={reminderTime}
          mode="time"
          is24Hour={false}
          display="default"
          onChange={onTimeChange}
        />
      )}

      {archivedTrackers.length > 0 && (
        <View style={styles.section}>
          <Text variant="labelLarge" style={styles.sectionLabel}>
            ARCHIVED TRACKERS
          </Text>
          <Surface style={styles.card} elevation={1}>
            {archivedTrackers.map((t, index) => (
              <React.Fragment key={t.id}>
                {index > 0 && <Divider style={styles.divider} />}
                <List.Item
                  title={t.name}
                  description={t.type}
                  left={() => (
                    <View style={{ justifyContent: 'center', marginLeft: 12 }}>
                      <MaterialCommunityIcons
                        name={t.icon as any}
                        size={24}
                        color={t.color}
                      />
                    </View>
                  )}
                  right={() => (
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <TouchableOpacity
                        onPress={() => handleRestoreTracker(t.id)}
                        style={styles.restoreButton}
                      >
                        <Text style={styles.restoreButtonText}>Restore</Text>
                      </TouchableOpacity>
                      <IconButton
                        icon="delete-outline"
                        iconColor={theme.colors.error}
                        onPress={() => handleDeleteArchived(t)}
                        accessibilityLabel={`Permanently delete ${t.name}`}
                      />
                    </View>
                  )}
                />
              </React.Fragment>
            ))}
          </Surface>
        </View>
      )}

      <View style={styles.section}>
        <Text variant="labelLarge" style={styles.sectionLabel}>
          DATA MANAGEMENT
        </Text>
        <Surface style={styles.card} elevation={1}>
          <List.Item
            title="Export Data"
            description="Backup your trackers and logs to a JSON file"
            left={(props) => <List.Icon {...props} icon="download" />}
            onPress={handleExport}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          <Divider style={styles.divider} />
          <List.Item
            title="Import Data"
            description="Restore your data from a backup file"
            left={(props) => <List.Icon {...props} icon="upload" />}
            onPress={handleImport}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          <Divider style={styles.divider} />
          <List.Item
            title="Clear All Data"
            titleStyle={{ color: theme.colors.error }}
            description="Permanently delete all trackers and logs"
            left={(props) => (
              <List.Icon {...props} icon="delete" color={theme.colors.error} />
            )}
            onPress={handleClearData}
          />
        </Surface>
      </View>

      <View style={styles.section}>
        <Text variant="labelLarge" style={styles.sectionLabel}>
          APP
        </Text>
        <Surface style={styles.card} elevation={1}>
          <List.Item
            title="Shortcuts / NFC Setup"
            description="Automate logging with NFC tags"
            left={(props) => <List.Icon {...props} icon="link-variant" />}
            onPress={() => router.push('/shortcuts')}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          <Divider style={styles.divider} />
          <List.Item
            title="Version"
            description="1.0.0"
            left={(props) => <List.Icon {...props} icon="information" />}
          />
        </Surface>
      </View>

      <View style={styles.footer}>
        <MaterialCommunityIcons name="heart" size={16} color={theme.colors.primary} />
        <Text variant="bodySmall" style={styles.footerText}>
          Built for privacy and performance
        </Text>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  section: { marginBottom: 24 },
  sectionLabel: { color: '#888', marginBottom: 8, marginLeft: 4, letterSpacing: 1 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1E1E1E',
    overflow: 'hidden',
  },
  divider: { backgroundColor: '#2C2C2C' },
  restoreButton: {
    alignSelf: 'center',
    backgroundColor: '#663399',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  restoreButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  footer: {
    alignItems: 'center',
    marginTop: 20,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  footerText: { color: '#A6A1AE', marginLeft: 8 },
  troubleshootText: {
    color: '#B8B4C2',
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 12,
    textDecorationLine: 'underline',
  },
});
