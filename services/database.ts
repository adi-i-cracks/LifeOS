import * as SQLite from 'expo-sqlite';
// @ts-ignore
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Alert } from 'react-native';
import * as Updates from 'expo-updates';

export type TrackerType = 'boolean' | 'counter' | 'scalar' | 'text';

export interface Tracker {
  id: number;
  name: string;
  type: TrackerType;
  icon: string;
  color: string;
  goal: number;
  archived: number;
}

export interface Log {
  id: number;
  tracker_id: number;
  value: string;
  note?: string;
  timestamp: string;
}

export interface LogWithTrackerInfo extends Log {
  tracker_name: string;
  tracker_type: TrackerType;
  tracker_icon: string;
  tracker_color: string;
}

const dbInstance = SQLite.openDatabaseSync('lifeos.db');

export const initDatabase = async () => {
  try {
    // 1. Create Tables
    await dbInstance.execAsync(`
      CREATE TABLE IF NOT EXISTS trackers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        color TEXT NOT NULL,
        icon TEXT NOT NULL,
        goal INTEGER DEFAULT 0,
        archived INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tracker_id INTEGER NOT NULL,
        value REAL NOT NULL,
        timestamp TEXT NOT NULL,
        note TEXT,
        FOREIGN KEY (tracker_id) REFERENCES trackers (id)
      );
    `);

    // 2. MIGRATION: Attempt to add columns for existing users
    try {
      await dbInstance.execAsync('ALTER TABLE trackers ADD COLUMN goal INTEGER DEFAULT 0;');
    } catch (e) { /* Column likely exists, ignore */ }

    try {
      await dbInstance.execAsync('ALTER TABLE trackers ADD COLUMN archived INTEGER DEFAULT 0;');
    } catch (e) { /* Column likely exists, ignore */ }

    console.log('Database initialized and migrated successfully');
    return dbInstance;
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
};

// Tracker Functions
export async function getTrackers(database: SQLite.SQLiteDatabase): Promise<Tracker[]> {
  return await database.getAllAsync<Tracker>('SELECT * FROM trackers WHERE archived = 0 ORDER BY name ASC');
}

export async function getTrackerById(database: SQLite.SQLiteDatabase, id: number): Promise<Tracker | null> {
  return await database.getFirstAsync<Tracker>('SELECT * FROM trackers WHERE id = ?', [id]);
}

export async function addTracker(database: SQLite.SQLiteDatabase, tracker: Omit<Tracker, 'id' | 'archived' | 'goal'>) {
  return await database.runAsync(
    'INSERT INTO trackers (name, type, icon, color, goal, archived) VALUES (?, ?, ?, ?, ?, ?)',
    [tracker.name, tracker.type, tracker.icon, tracker.color, 0, 0]
  );
}

export async function updateTracker(database: SQLite.SQLiteDatabase, id: number, tracker: Partial<Tracker>) {
  const fields = [];
  const values = [];
  if (tracker.name) { fields.push('name = ?'); values.push(tracker.name); }
  if (tracker.type) { fields.push('type = ?'); values.push(tracker.type); }
  if (tracker.icon) { fields.push('icon = ?'); values.push(tracker.icon); }
  if (tracker.color) { fields.push('color = ?'); values.push(tracker.color); }
  if (tracker.goal !== undefined) { fields.push('goal = ?'); values.push(tracker.goal); }
  if (tracker.archived !== undefined) { fields.push('archived = ?'); values.push(tracker.archived); }
  
  if (fields.length === 0) return;

  values.push(id);
  return await database.runAsync(`UPDATE trackers SET ${fields.join(', ')} WHERE id = ?`, values);
}

export async function deleteTracker(database: SQLite.SQLiteDatabase, id: number) {
  return await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM logs WHERE tracker_id = ?', [id]);
    await database.runAsync('DELETE FROM trackers WHERE id = ?', [id]);
  });
}

export async function checkTrackerExists(database: SQLite.SQLiteDatabase, name: string, excludeId?: number): Promise<boolean> {
  const query = excludeId 
    ? 'SELECT id FROM trackers WHERE name = ? AND id != ? LIMIT 1' 
    : 'SELECT id FROM trackers WHERE name = ? LIMIT 1';
  const params = excludeId ? [name, excludeId] : [name];
  const result = await database.getFirstAsync(query, params);
  return !!result;
}

// Log Functions
export const addLog = async (db: SQLite.SQLiteDatabase, trackerId: number, value: number | string, date: Date, type: string, note: string = '') => {
  const dateStr = date.toISOString();
  
  // 1. If Counter: Always INSERT
  if (type === 'counter') {
    return await db.runAsync(
      'INSERT INTO logs (tracker_id, value, timestamp, note) VALUES (?, ?, ?, ?)',
      [trackerId, value, dateStr, note]
    );
  }

  // 2. If Scalar/Boolean: Check for existing log TODAY
  const startOfDay = dateStr.split('T')[0]; 
  const existing = await db.getAllAsync<{ id: number }>(
    'SELECT id FROM logs WHERE tracker_id = ? AND timestamp LIKE ?', 
    [trackerId, `${startOfDay}%`]
  );

  if (existing.length > 0) {
    // UPDATE existing entry (and update the note)
    return await db.runAsync(
      'UPDATE logs SET value = ?, timestamp = ?, note = ? WHERE id = ?',
      [value, dateStr, note, existing[0].id]
    );
  } else {
    // INSERT new entry
    return await db.runAsync(
      'INSERT INTO logs (tracker_id, value, timestamp, note) VALUES (?, ?, ?, ?)',
      [trackerId, value, dateStr, note]
    );
  }
};

export async function getLogs(database: SQLite.SQLiteDatabase, trackerId: number): Promise<Log[]> {
  return await database.getAllAsync<Log>(
    'SELECT * FROM logs WHERE tracker_id = ? ORDER BY timestamp DESC',
    [trackerId]
  );
}

export async function deleteLog(database: SQLite.SQLiteDatabase, id: number) {
  return await database.runAsync('DELETE FROM logs WHERE id = ?', [id]);
}

export async function getAllLogsWithTrackerInfo(database: SQLite.SQLiteDatabase): Promise<LogWithTrackerInfo[]> {
  return await database.getAllAsync<LogWithTrackerInfo>(`
    SELECT 
      logs.id, 
      logs.value, 
      logs.timestamp, 
      trackers.name as tracker_name, 
      trackers.type as tracker_type, 
      trackers.icon as tracker_icon,
      trackers.color as tracker_color 
    FROM logs 
    JOIN trackers ON logs.tracker_id = trackers.id 
    ORDER BY logs.timestamp DESC
  `);
}

export async function getLogsByDate(database: SQLite.SQLiteDatabase, date: string): Promise<Log[]> {
  // date format: YYYY-MM-DD
  return await database.getAllAsync<Log>(
    "SELECT * FROM logs WHERE date(timestamp) = date(?) ORDER BY timestamp DESC",
    [date]
  );
}

export async function deleteLastLog(database: SQLite.SQLiteDatabase, trackerId: number, date?: string) {
  if (date) {
    return await database.runAsync(
      "DELETE FROM logs WHERE id = (SELECT id FROM logs WHERE tracker_id = ? AND date(timestamp) = date(?) ORDER BY timestamp DESC LIMIT 1)",
      [trackerId, date]
    );
  } else {
    return await database.runAsync(
      "DELETE FROM logs WHERE id = (SELECT id FROM logs WHERE tracker_id = ? ORDER BY timestamp DESC LIMIT 1)",
      [trackerId]
    );
  }
}

export async function deleteBooleanLogsForDate(database: SQLite.SQLiteDatabase, trackerId: number, date: string) {
  return await database.runAsync(
    "DELETE FROM logs WHERE tracker_id = ? AND date(timestamp) = date(?)",
    [trackerId, date]
  );
}

// Import/Export Functions
export async function exportData(database: SQLite.SQLiteDatabase) {
  try {
    const trackers = await database.getAllAsync('SELECT * FROM trackers');
    const logs = await database.getAllAsync('SELECT * FROM logs');

    const backupData = {
      trackers,
      logs,
      exportDate: new Date().toISOString(),
      version: '1.0.0'
    };

    const fileUri = `${FileSystem.documentDirectory}lifeos_backup.json`;
    await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(backupData, null, 2));

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri);
    } else {
      Alert.alert('Error', 'Sharing is not available on this device');
    }
  } catch (error) {
    console.error('Export failed:', error);
    Alert.alert('Export Failed', 'An error occurred while exporting your data.');
  }
}

export async function importData(database: SQLite.SQLiteDatabase) {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true
    });

    if (result.canceled) return;

    const fileContent = await FileSystem.readAsStringAsync(result.assets[0].uri);
    const backupData = JSON.parse(fileContent);

    if (!backupData.trackers || !backupData.logs) {
      throw new Error('Invalid backup file format');
    }

    Alert.alert(
      'Confirm Import',
      'This will DELETE all current data and replace it with the backup. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore Data',
          style: 'destructive',
          onPress: async () => {
            try {
              await database.withTransactionAsync(async () => {
                await database.runAsync('DELETE FROM logs');
                await database.runAsync('DELETE FROM trackers');

                for (const tracker of backupData.trackers) {
                  await database.runAsync(
                    'INSERT INTO trackers (id, name, type, icon, color, goal, archived) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [tracker.id, tracker.name, tracker.type, tracker.icon, tracker.color, tracker.goal || 0, tracker.archived || 0]
                  );
                }

                for (const log of backupData.logs) {
                  await database.runAsync(
                    'INSERT INTO logs (id, tracker_id, value, note, timestamp) VALUES (?, ?, ?, ?, ?)',
                    [log.id, log.tracker_id, log.value, log.note || '', log.timestamp]
                  );
                }
              });

              Alert.alert('Success', 'Data restored successfully. The app will now reload.', [
                { text: 'OK', onPress: () => Updates.reloadAsync() }
              ]);
            } catch (err) {
              console.error('Restore transaction failed:', err);
              Alert.alert('Error', 'Failed to restore data during transaction.');
            }
          }
        }
      ]
    );
  } catch (error) {
    console.error('Import failed:', error);
    Alert.alert('Import Failed', 'The selected file is invalid or an error occurred.');
  }
}

export async function clearAllData(database: SQLite.SQLiteDatabase) {
  Alert.alert(
    'Danger: Clear All Data',
    'Are you absolutely sure? This will permanently delete all trackers and logs.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete Everything',
        style: 'destructive',
        onPress: async () => {
          try {
            await database.withTransactionAsync(async () => {
              await database.runAsync('DELETE FROM logs');
              await database.runAsync('DELETE FROM trackers');
            });
            Alert.alert('Data Cleared', 'All data has been wiped.', [
              { text: 'OK', onPress: () => Updates.reloadAsync() }
            ]);
          } catch (err) {
            console.error('Wipe failed:', err);
            Alert.alert('Error', 'Failed to clear data.');
          }
        }
      }
    ]
  );
}
