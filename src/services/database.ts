import { format, parseISO, subDays, startOfDay, isAfter, isEqual } from 'date-fns';
import type { Log, LogWithTrackerInfo, Tracker, TrackerType } from '@/types/lifeos';

const TRACKERS_KEY = 'lifeos_trackers_v1';
const LOGS_KEY = 'lifeos_logs_v1';
const NEXT_IDS_KEY = 'lifeos_next_ids_v1';

const VALID_TRACKER_TYPES: ReadonlySet<TrackerType> = new Set([
  'boolean',
  'counter',
  'scalar',
  'text',
]);

interface NextIds {
  tracker: number;
  log: number;
}

function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    console.error(`Failed to write ${key} to localStorage:`, err);
    throw new Error('Browser storage is full or unavailable.');
  }
}

function readTrackers(): Tracker[] {
  try {
    const raw = localStorage.getItem(TRACKERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeTrackers(trackers: Tracker[]) {
  safeSetItem(TRACKERS_KEY, JSON.stringify(trackers));
}

function readLogs(): Log[] {
  try {
    const raw = localStorage.getItem(LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLogs(logs: Log[]) {
  safeSetItem(LOGS_KEY, JSON.stringify(logs));
}

function getNextId(kind: keyof NextIds, existingMax: number): number {
  let ids: NextIds = { tracker: 1, log: 1 };
  try {
    const raw = localStorage.getItem(NEXT_IDS_KEY);
    if (raw) {
      ids = { ...ids, ...JSON.parse(raw) };
    }
  } catch {
    // ignore corrupted ID cache
  }
  const next = Math.max(ids[kind], existingMax + 1);
  ids[kind] = next + 1;
  safeSetItem(NEXT_IDS_KEY, JSON.stringify(ids));
  return next;
}

export function safeParseTimestamp(ts: string): Date {
  const normalized = ts.includes(' ') && !ts.includes('T') ? ts.replace(' ', 'T') : ts;
  return parseISO(normalized);
}

function getTimestampMs(ts: string): number {
  const ms = safeParseTimestamp(ts).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

export function getLogDateKey(ts: string): string {
  return format(safeParseTimestamp(ts), 'yyyy-MM-dd');
}

export function getTrackers(includeArchived = false): Tracker[] {
  const trackers = readTrackers();
  const filtered = includeArchived
    ? trackers
    : trackers.filter((t) => (t.archived ?? 0) === 0);
  return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
}

export function getArchivedTrackers(): Tracker[] {
  return readTrackers()
    .filter((t) => (t.archived ?? 0) === 1)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getTrackerById(id: number): Tracker | null {
  return readTrackers().find((t) => t.id === id) ?? null;
}

export function checkTrackerExists(name: string, excludeId?: number): boolean {
  const normalized = name.trim().toLowerCase();
  return readTrackers().some(
    (t) =>
      t.name.trim().toLowerCase() === normalized &&
      (excludeId === undefined || t.id !== excludeId),
  );
}

export function addTracker(
  tracker: Omit<Tracker, 'id' | 'archived' | 'goal'> & { goal?: number },
): Tracker {
  const trackers = readTrackers();
  const maxId = trackers.reduce((max, t) => Math.max(max, t.id), 0);
  const normalizedGoal =
    tracker.goal !== undefined && Number.isFinite(Number(tracker.goal))
      ? Math.max(0, Number(tracker.goal))
      : 0;
  const newTracker: Tracker = {
    ...tracker,
    name: tracker.name.trim(),
    id: getNextId('tracker', maxId),
    goal: normalizedGoal,
    archived: 0,
  };
  writeTrackers([...trackers, newTracker]);
  return newTracker;
}

export function createStarterTrackers(
  templates: Array<Omit<Tracker, 'id' | 'archived'>>,
): Tracker[] {
  const trackers = readTrackers();
  const existingNames = new Set(trackers.map((t) => t.name.trim().toLowerCase()));
  const created: Tracker[] = [];
  let maxId = trackers.reduce((max, t) => Math.max(max, t.id), 0);

  for (const template of templates) {
    const cleanName = template.name.trim();
    if (!cleanName || existingNames.has(cleanName.toLowerCase())) continue;
    existingNames.add(cleanName.toLowerCase());
    const nextId = getNextId('tracker', maxId);
    maxId = Math.max(maxId, nextId);
    const createdTracker: Tracker = {
      ...template,
      name: cleanName,
      id: nextId,
      goal:
        template.goal !== undefined && Number.isFinite(Number(template.goal))
          ? Math.max(0, Number(template.goal))
          : 0,
      archived: 0,
    };
    created.push(createdTracker);
  }

  if (created.length > 0) {
    writeTrackers([...trackers, ...created]);
  }
  return created;
}

export function updateTracker(id: number, patch: Partial<Tracker>): Tracker | null {
  const trackers = readTrackers();
  let updated: Tracker | null = null;
  const next = trackers.map((t) => {
    if (t.id !== id) return t;
    updated = {
      ...t,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : t.name,
      goal:
        patch.goal !== undefined && Number.isFinite(Number(patch.goal))
          ? Math.max(0, Number(patch.goal))
          : t.goal,
    };
    return updated;
  });
  writeTrackers(next);
  return updated;
}

export function archiveTracker(id: number): Tracker | null {
  return updateTracker(id, { archived: 1 });
}

export function restoreTracker(id: number): Tracker | null {
  return updateTracker(id, { archived: 0 });
}

export function deleteTracker(id: number): void {
  writeTrackers(readTrackers().filter((t) => t.id !== id));
  writeLogs(readLogs().filter((l) => l.tracker_id !== id));
}

export function addLog(
  trackerId: number,
  value: number | string,
  date: Date,
  type: string,
  note: string = '',
): Log {
  const logs = readLogs();
  const now = new Date();
  const timestampDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
    now.getMilliseconds(),
  );
  const dateStr = timestampDate.toISOString();
  const targetDayKey = format(date, 'yyyy-MM-dd');
  const stringVal = String(value);

  if (type !== 'counter') {
    const existingIndex = logs.findIndex(
      (l) => l.tracker_id === trackerId && getLogDateKey(l.timestamp) === targetDayKey,
    );
    if (existingIndex !== -1) {
      const updatedLog: Log = {
        ...logs[existingIndex],
        value: stringVal,
        timestamp: dateStr,
        note,
      };
      const nextLogs = [...logs];
      nextLogs[existingIndex] = updatedLog;
      writeLogs(nextLogs);
      return updatedLog;
    }
  }

  const maxId = logs.reduce((max, l) => Math.max(max, l.id), 0);
  const newLog: Log = {
    id: getNextId('log', maxId),
    tracker_id: trackerId,
    value: stringVal,
    timestamp: dateStr,
    note,
  };
  writeLogs([...logs, newLog]);
  return newLog;
}

export function getAllLogs(): Log[] {
  return readLogs()
    .filter((l) => !Number.isNaN(safeParseTimestamp(l.timestamp).getTime()))
    .sort(
      (a, b) => getTimestampMs(a.timestamp) - getTimestampMs(b.timestamp) || a.id - b.id,
    );
}

export function getLogsByDate(dateKey: string): Log[] {
  return readLogs()
    .filter((l) => getLogDateKey(l.timestamp) === dateKey)
    .sort(
      (a, b) => getTimestampMs(b.timestamp) - getTimestampMs(a.timestamp) || b.id - a.id,
    );
}

export function getLogsSinceDays(days: number): Log[] {
  const cutoff = startOfDay(subDays(new Date(), days));
  return readLogs()
    .filter((l) => {
      const d = safeParseTimestamp(l.timestamp);
      if (Number.isNaN(d.getTime())) return false;
      const day = startOfDay(d);
      return isAfter(day, cutoff) || isEqual(day, cutoff);
    })
    .sort(
      (a, b) => getTimestampMs(a.timestamp) - getTimestampMs(b.timestamp) || a.id - b.id,
    );
}

export function deleteLog(id: number): void {
  writeLogs(readLogs().filter((l) => l.id !== id));
}

export function deleteLastLog(trackerId: number, dateKey?: string): void {
  const logs = readLogs();
  const matching = logs
    .filter(
      (l) =>
        l.tracker_id === trackerId &&
        (!dateKey || getLogDateKey(l.timestamp) === dateKey),
    )
    .sort(
      (a, b) => getTimestampMs(b.timestamp) - getTimestampMs(a.timestamp) || b.id - a.id,
    );
  if (matching.length === 0) return;
  const targetId = matching[0].id;
  writeLogs(logs.filter((l) => l.id !== targetId));
}

export function deleteLogsForDate(trackerId: number, dateKey: string): void {
  writeLogs(
    readLogs().filter(
      (l) => !(l.tracker_id === trackerId && getLogDateKey(l.timestamp) === dateKey),
    ),
  );
}

export function deleteBooleanLogsForDate(trackerId: number, dateKey: string): void {
  deleteLogsForDate(trackerId, dateKey);
}

export function getAllLogsWithTrackerInfo(): LogWithTrackerInfo[] {
  const trackers = readTrackers();
  const trackerMap = new Map(trackers.map((t) => [t.id, t]));
  return readLogs()
    .map((log) => {
      const tracker = trackerMap.get(log.tracker_id);
      if (!tracker) return null;
      return {
        ...log,
        value: String(log.value),
        tracker_name: tracker.name,
        tracker_type: tracker.type,
        tracker_icon: tracker.icon,
        tracker_color: tracker.color,
      };
    })
    .filter((item): item is LogWithTrackerInfo => item !== null)
    .sort(
      (a, b) => getTimestampMs(b.timestamp) - getTimestampMs(a.timestamp) || b.id - a.id,
    );
}

export function exportBackupJson(): string {
  const trackers = readTrackers();
  const logs = readLogs();
  return JSON.stringify(
    {
      trackers,
      logs,
      exportDate: new Date().toISOString(),
      version: '1.0.0',
    },
    null,
    2,
  );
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
      value: l.value !== undefined && l.value !== null ? String(l.value) : '',
      note: l.note ? String(l.note) : '',
      timestamp,
    };
  });

  return { trackers: normalizedTrackers, logs: normalizedLogs };
}

export function importBackupJson(jsonText: string): {
  trackerCount: number;
  logCount: number;
} {
  const { trackers: normalizedTrackers, logs: normalizedLogs } =
    validateBackupJson(jsonText);

  writeTrackers(normalizedTrackers);
  writeLogs(normalizedLogs);

  const maxT = normalizedTrackers.reduce((m, t) => Math.max(m, t.id), 0);
  const maxL = normalizedLogs.reduce((m, l) => Math.max(m, l.id), 0);
  safeSetItem(NEXT_IDS_KEY, JSON.stringify({ tracker: maxT + 1, log: maxL + 1 }));

  return { trackerCount: normalizedTrackers.length, logCount: normalizedLogs.length };
}

export function clearAllData(): void {
  localStorage.removeItem(TRACKERS_KEY);
  localStorage.removeItem(LOGS_KEY);
  localStorage.removeItem(NEXT_IDS_KEY);
}
