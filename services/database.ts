import { format, parseISO } from 'date-fns';
import * as SQLite from 'expo-sqlite';
// @ts-ignore
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Alert } from 'react-native';
import * as Updates from 'expo-updates';

export type TrackerType = 'boolean' | 'counter' | 'scalar' | 'text';

const VALID_TRACKER_TYPES = new Set<TrackerType>([
  'boolean',
  'counter',
  'scalar',
  'text',
]);

export function safeParseTimestamp(ts: string): Date {
  if (!ts) return new Date(NaN);
  const normalized = ts.includes(' ') && !ts.includes('T') ? ts.replace(' ', 'T') : ts;
  return parseISO(normalized);
}

export function getLogDateKey(ts: string): string {
  const parsed = safeParseTimestamp(ts);
  if (Number.isNaN(parsed.getTime())) return '';
  return format(parsed, 'yyyy-MM-dd');
}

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

export const initDatabase = async () => {
  try {
    const dbInstance = await SQLite.openDatabaseAsync('lifeos.db');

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
      await dbInstance.execAsync(
        'ALTER TABLE trackers ADD COLUMN goal INTEGER DEFAULT 0;',
      );
    } catch (e) {
      /* Column likely exists, ignore */
    }

    try {
      await dbInstance.execAsync(
        'ALTER TABLE trackers ADD COLUMN archived INTEGER DEFAULT 0;',
      );
    } catch (e) {
      /* Column likely exists, ignore */
    }

    console.log('Database initialized and migrated successfully');
    return dbInstance;
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
};

// Tracker Functions
export async function getTrackers(
  database: SQLite.SQLiteDatabase,
  includeArchived = false,
): Promise<Tracker[]> {
  const query = includeArchived
    ? 'SELECT * FROM trackers ORDER BY id ASC'
    : 'SELECT * FROM trackers WHERE archived = 0 ORDER BY id ASC';
  return await database.getAllAsync<Tracker>(query);
}

export async function getArchivedTrackers(
  database: SQLite.SQLiteDatabase,
): Promise<Tracker[]> {
  return await database.getAllAsync<Tracker>(
    'SELECT * FROM trackers WHERE archived = 1 ORDER BY name ASC',
  );
}

export async function getTrackerById(
  database: SQLite.SQLiteDatabase,
  id: number,
): Promise<Tracker | null> {
  return await database.getFirstAsync<Tracker>('SELECT * FROM trackers WHERE id = ?', [
    id,
  ]);
}

export async function addTracker(
  database: SQLite.SQLiteDatabase,
  tracker: Omit<Tracker, 'id' | 'archived' | 'goal'> & { goal?: number },
) {
  const normalizedGoal =
    tracker.goal !== undefined && Number.isFinite(Number(tracker.goal))
      ? Math.max(0, Number(tracker.goal))
      : 0;
  return await database.runAsync(
    'INSERT INTO trackers (name, type, icon, color, goal, archived) VALUES (?, ?, ?, ?, ?, ?)',
    [tracker.name.trim(), tracker.type, tracker.icon, tracker.color, normalizedGoal, 0],
  );
}

export async function createStarterTrackers(
  database: SQLite.SQLiteDatabase,
  templates: Array<Omit<Tracker, 'id' | 'archived'>>,
): Promise<number> {
  const existing = await database.getAllAsync<{ name: string }>(
    'SELECT name FROM trackers',
  );
  const existingNames = new Set(existing.map((t) => t.name.trim().toLowerCase()));
  let createdCount = 0;

  await database.withTransactionAsync(async () => {
    for (const template of templates) {
      const cleanName = template.name.trim();
      if (!cleanName || existingNames.has(cleanName.toLowerCase())) continue;
      existingNames.add(cleanName.toLowerCase());
      const goal =
        template.goal !== undefined && Number.isFinite(Number(template.goal))
          ? Math.max(0, Number(template.goal))
          : 0;
      await database.runAsync(
        'INSERT INTO trackers (name, type, icon, color, goal, archived) VALUES (?, ?, ?, ?, ?, ?)',
        [cleanName, template.type, template.icon, template.color, goal, 0],
      );
      createdCount += 1;
    }
  });

  return createdCount;
}

export async function updateTracker(
  database: SQLite.SQLiteDatabase,
  id: number,
  tracker: Partial<Tracker>,
) {
  const fields = [];
  const values = [];
  if (tracker.name !== undefined) {
    fields.push('name = ?');
    values.push(tracker.name.trim());
  }
  if (tracker.type !== undefined) {
    fields.push('type = ?');
    values.push(tracker.type);
  }
  if (tracker.icon !== undefined) {
    fields.push('icon = ?');
    values.push(tracker.icon);
  }
  if (tracker.color !== undefined) {
    fields.push('color = ?');
    values.push(tracker.color);
  }
  if (tracker.goal !== undefined && Number.isFinite(Number(tracker.goal))) {
    fields.push('goal = ?');
    values.push(Math.max(0, Number(tracker.goal)));
  }
  if (tracker.archived !== undefined) {
    fields.push('archived = ?');
    values.push(tracker.archived);
  }

  if (fields.length === 0) return;

  values.push(id);
  return await database.runAsync(
    `UPDATE trackers SET ${fields.join(', ')} WHERE id = ?`,
    values,
  );
}

export async function archiveTracker(database: SQLite.SQLiteDatabase, id: number) {
  return await updateTracker(database, id, { archived: 1 });
}

export async function restoreTracker(database: SQLite.SQLiteDatabase, id: number) {
  return await updateTracker(database, id, { archived: 0 });
}

export async function deleteTracker(database: SQLite.SQLiteDatabase, id: number) {
  return await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM logs WHERE tracker_id = ?', [id]);
    await database.runAsync('DELETE FROM trackers WHERE id = ?', [id]);
  });
}

export async function checkTrackerExists(
  database: SQLite.SQLiteDatabase,
  name: string,
  excludeId?: number,
): Promise<boolean> {
  const cleanName = name.trim();
  const query = excludeId
    ? 'SELECT id FROM trackers WHERE LOWER(TRIM(name)) = LOWER(?) AND id != ? LIMIT 1'
    : 'SELECT id FROM trackers WHERE LOWER(TRIM(name)) = LOWER(?) LIMIT 1';
  const params = excludeId ? [cleanName, excludeId] : [cleanName];
  const result = await database.getFirstAsync(query, params);
  return !!result;
}

// Log Functions
export const addLog = async (
  db: SQLite.SQLiteDatabase,
  trackerId: number,
  value: number | string,
  date: Date,
  type: string,
  note: string = '',
) => {
  const dateStr = date.toISOString();

  // 1. If Counter: Always INSERT
  if (type === 'counter') {
    return await db.runAsync(
      'INSERT INTO logs (tracker_id, value, timestamp, note) VALUES (?, ?, ?, ?)',
      [trackerId, value, dateStr, note],
    );
  }

  // 2. If Scalar/Boolean/Text: Check for existing log on that local date
  const dayPrefix = format(date, 'yyyy-MM-dd');
  const existing = await db.getAllAsync<{ id: number }>(
    'SELECT id FROM logs WHERE tracker_id = ? AND date(timestamp) = date(?) ORDER BY id DESC LIMIT 1',
    [trackerId, dayPrefix],
  );

  if (existing.length > 0) {
    // UPDATE existing entry (and update the note)
    return await db.runAsync(
      'UPDATE logs SET value = ?, timestamp = ?, note = ? WHERE id = ?',
      [value, dateStr, note, existing[0].id],
    );
  } else {
    // INSERT new entry
    return await db.runAsync(
      'INSERT INTO logs (tracker_id, value, timestamp, note) VALUES (?, ?, ?, ?)',
      [trackerId, value, dateStr, note],
    );
  }
};

export async function getAllLogs(database: SQLite.SQLiteDatabase): Promise<Log[]> {
  return await database.getAllAsync<Log>(
    'SELECT * FROM logs ORDER BY timestamp ASC, id ASC',
  );
}

export async function getLogsSinceDays(
  database: SQLite.SQLiteDatabase,
  days: number,
): Promise<Log[]> {
  return await database.getAllAsync<Log>(
    "SELECT * FROM logs WHERE date(timestamp) >= date('now', ?) ORDER BY timestamp ASC, id ASC",
    [`-${days} days`],
  );
}

export async function getLogs(
  database: SQLite.SQLiteDatabase,
  trackerId: number,
): Promise<Log[]> {
  return await database.getAllAsync<Log>(
    'SELECT * FROM logs WHERE tracker_id = ? ORDER BY timestamp DESC',
    [trackerId],
  );
}

export async function deleteLog(database: SQLite.SQLiteDatabase, id: number) {
  return await database.runAsync('DELETE FROM logs WHERE id = ?', [id]);
}

export async function getAllLogsWithTrackerInfo(
  database: SQLite.SQLiteDatabase,
): Promise<LogWithTrackerInfo[]> {
  return await database.getAllAsync<LogWithTrackerInfo>(`
    SELECT 
      logs.id, 
      logs.value, 
      logs.timestamp, 
      logs.note,
      trackers.name as tracker_name, 
      trackers.type as tracker_type, 
      trackers.icon as tracker_icon,
      trackers.color as tracker_color 
    FROM logs 
    JOIN trackers ON logs.tracker_id = trackers.id 
    ORDER BY logs.timestamp DESC
  `);
}

export async function getLogsByDate(
  database: SQLite.SQLiteDatabase,
  date: string,
): Promise<Log[]> {
  // date format: YYYY-MM-DD
  return await database.getAllAsync<Log>(
    'SELECT * FROM logs WHERE date(timestamp) = date(?) ORDER BY timestamp DESC',
    [date],
  );
}

export async function deleteLastLog(
  database: SQLite.SQLiteDatabase,
  trackerId: number,
  date?: string,
) {
  if (date) {
    return await database.runAsync(
      'DELETE FROM logs WHERE id = (SELECT id FROM logs WHERE tracker_id = ? AND date(timestamp) = date(?) ORDER BY timestamp DESC, id DESC LIMIT 1)',
      [trackerId, date],
    );
  } else {
    return await database.runAsync(
      'DELETE FROM logs WHERE id = (SELECT id FROM logs WHERE tracker_id = ? ORDER BY timestamp DESC, id DESC LIMIT 1)',
      [trackerId],
    );
  }
}

export async function deleteLogsForDate(
  database: SQLite.SQLiteDatabase,
  trackerId: number,
  date: string,
) {
  return await database.runAsync(
    'DELETE FROM logs WHERE tracker_id = ? AND date(timestamp) = date(?)',
    [trackerId, date],
  );
}
export async function deleteBooleanLogsForDate(
  database: SQLite.SQLiteDatabase,
  trackerId: number,
  date: string,
) {
  return await database.runAsync(
    'DELETE FROM logs WHERE tracker_id = ? AND date(timestamp) = date(?)',
    [trackerId, date],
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
      version: '1.0.0',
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

export function validateBackupJson(jsonText: string): {
  trackers: Tracker[];
  logs: Log[];
} {
  const parsed = JSON.parse(jsonText);
  if (!parsed || !Array.isArray(parsed.trackers) || !Array.isArray(parsed.logs)) {
    throw new Error('Invalid backup file format. Expected { trackers, logs }.');
  }

  const seenTrackerIds = new Set<number>();
  const seenTrackerNames = new Set<string>();
  const normalizedTrackers: Tracker[] = parsed.trackers.map((t: any, idx: number) => {
    const id = Number(t?.id);
    const name = typeof t?.name === 'string' ? t.name.trim() : '';
    const type = t?.type as TrackerType;

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error(`Invalid tracker ID at index ${idx}.`);
    }
    if (seenTrackerIds.has(id)) {
      throw new Error(`Duplicate tracker ID ${id} in backup file.`);
    }
    seenTrackerIds.add(id);

    if (!name) {
      throw new Error(`Missing tracker name at index ${idx}.`);
    }
    const lowerName = name.toLowerCase();
    if (seenTrackerNames.has(lowerName)) {
      throw new Error(`Duplicate tracker name "${name}" in backup file.`);
    }
    seenTrackerNames.add(lowerName);

    if (!VALID_TRACKER_TYPES.has(type)) {
      throw new Error(`Unsupported tracker type "${String(t?.type)}" for "${name}".`);
    }

    return {
      id,
      name,
      type,
      icon: String(t.icon || 'star'),
      color: String(t.color || '#663399'),
      goal: Number.isFinite(Number(t.goal)) ? Math.max(0, Number(t.goal)) : 0,
      archived: Number.isFinite(Number(t.archived)) ? Number(t.archived) : 0,
    };
  });

  const seenLogIds = new Set<number>();
  const normalizedLogs: Log[] = parsed.logs.map((l: any, idx: number) => {
    const id = Number(l?.id);
    const trackerId = Number(l?.tracker_id);
    const timestamp = typeof l?.timestamp === 'string' ? l.timestamp : '';
    const parsedDate = safeParseTimestamp(timestamp);

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !Number.isInteger(trackerId) ||
      trackerId <= 0
    ) {
      throw new Error(`Invalid log ID or tracker reference at index ${idx}.`);
    }
    if (seenLogIds.has(id)) {
      throw new Error(`Duplicate log ID ${id} in backup file.`);
    }
    seenLogIds.add(id);

    if (!timestamp || Number.isNaN(parsedDate.getTime())) {
      throw new Error(`Invalid log timestamp at index ${idx}.`);
    }

    return {
      id,
      tracker_id: trackerId,
      value: l?.value !== undefined && l?.value !== null ? String(l.value) : '',
      note: typeof l?.note === 'string' ? l.note : '',
      timestamp,
    };
  });

  return { trackers: normalizedTrackers, logs: normalizedLogs };
}

export async function importData(database: SQLite.SQLiteDatabase) {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true,
    });

    if (result.canceled) return;

    const fileContent = await FileSystem.readAsStringAsync(result.assets[0].uri);
    const backupData = validateBackupJson(fileContent);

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
                    [
                      tracker.id,
                      tracker.name,
                      tracker.type,
                      tracker.icon,
                      tracker.color,
                      tracker.goal || 0,
                      tracker.archived || 0,
                    ],
                  );
                }

                for (const log of backupData.logs) {
                  await database.runAsync(
                    'INSERT INTO logs (id, tracker_id, value, note, timestamp) VALUES (?, ?, ?, ?, ?)',
                    [log.id, log.tracker_id, log.value, log.note || '', log.timestamp],
                  );
                }
              });

              Alert.alert(
                'Success',
                'Data restored successfully. The app will now reload.',
                [{ text: 'OK', onPress: () => Updates.reloadAsync() }],
              );
            } catch (err) {
              console.error('Restore transaction failed:', err);
              Alert.alert('Error', 'Failed to restore data during transaction.');
            }
          },
        },
      ],
    );
  } catch (error) {
    console.error('Import failed:', error);
    const message =
      error instanceof Error
        ? error.message
        : 'The selected file is invalid or an error occurred.';
    Alert.alert('Import Failed', message);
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
              { text: 'OK', onPress: () => Updates.reloadAsync() },
            ]);
          } catch (err) {
            console.error('Wipe failed:', err);
            Alert.alert('Error', 'Failed to clear data.');
          }
        },
      },
    ],
  );
}
