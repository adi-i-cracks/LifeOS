import { beforeEach, describe, expect, it } from 'vitest';
import { format, subDays } from 'date-fns';
import {
  addLog,
  addTracker,
  archiveTracker,
  checkTrackerExists,
  clearAllData,
  createStarterTrackers,
  deleteBooleanLogsForDate,
  deleteLastLog,
  deleteLogsForDate,
  deleteTracker,
  exportBackupJson,
  getAllLogsWithTrackerInfo,
  getArchivedTrackers,
  getLogsByDate,
  getTrackerById,
  getTrackers,
  importBackupJson,
  restoreTracker,
  updateTracker,
  validateBackupJson,
} from '@/services/database';

describe('database service', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('creates, updates, sorts, checks duplicates, and deletes trackers', () => {
    const t1 = addTracker({
      name: '  Yoga  ',
      type: 'boolean',
      icon: 'yoga',
      color: '#4CAF50',
    });
    const t2 = addTracker({
      name: 'Coffee',
      type: 'counter',
      icon: 'coffee',
      color: '#FF9800',
      goal: 3,
    });

    expect(t1.name).toBe('Yoga');
    expect(t2.goal).toBe(3);
    expect(getTrackers().map((t) => t.name)).toEqual(['Coffee', 'Yoga']);
    expect(checkTrackerExists('yoga')).toBe(true);
    expect(checkTrackerExists('yoga', t1.id)).toBe(false);

    updateTracker(t2.id, { name: 'Espresso', goal: 2 });
    expect(getTrackerById(t2.id)?.name).toBe('Espresso');
    expect(getTrackerById(t2.id)?.goal).toBe(2);

    addLog(t1.id, 'true', new Date(), t1.type);
    deleteTracker(t1.id);
    expect(getTrackerById(t1.id)).toBeNull();
    expect(getAllLogsWithTrackerInfo()).toHaveLength(0);
  });

  it('archives and restores trackers without losing logs and creates starter packs safely', () => {
    const created = createStarterTrackers([
      { name: 'Mood', type: 'scalar', icon: 'emoticon-happy', color: '#9C27B0', goal: 7 },
      { name: 'Water', type: 'counter', icon: 'water', color: '#03A9F4', goal: 8 },
      { name: 'mood', type: 'scalar', icon: 'emoticon-happy', color: '#9C27B0', goal: 7 },
    ]);

    expect(created).toHaveLength(2);
    const mood = created[0];
    addLog(mood.id, '8', new Date(), mood.type);

    archiveTracker(mood.id);
    expect(getTrackers().map((t) => t.name)).toEqual(['Water']);
    expect(getArchivedTrackers().map((t) => t.name)).toEqual(['Mood']);
    expect(getTrackers(true)).toHaveLength(2);
    expect(getAllLogsWithTrackerInfo()).toHaveLength(1);

    restoreTracker(mood.id);
    expect(getArchivedTrackers()).toHaveLength(0);
    expect(getTrackers().map((t) => t.name)).toEqual(['Mood', 'Water']);
  });

  it('upserts daily boolean/scalar/text logs, appends counter logs, and clears logs by date', () => {
    const mood = addTracker({
      name: 'Mood',
      type: 'scalar',
      icon: 'emoticon-happy',
      color: '#2196F3',
    });
    const water = addTracker({
      name: 'Water',
      type: 'counter',
      icon: 'water',
      color: '#03A9F4',
    });
    const habit = addTracker({
      name: 'Read',
      type: 'boolean',
      icon: 'book-open-variant',
      color: '#9C27B0',
    });

    const today = new Date();
    const yesterday = subDays(today, 1);
    const todayKey = format(today, 'yyyy-MM-dd');
    const yesterdayKey = format(yesterday, 'yyyy-MM-dd');

    // Scalar should upsert on the same calendar day
    addLog(mood.id, '6', today, mood.type);
    addLog(mood.id, '8', today, mood.type);
    addLog(mood.id, '7', yesterday, mood.type);
    const moodLogs = getLogsByDate(todayKey).filter((l) => l.tracker_id === mood.id);
    expect(moodLogs).toHaveLength(1);
    expect(moodLogs[0].value).toBe('8');

    deleteLogsForDate(mood.id, todayKey);
    expect(getLogsByDate(todayKey).filter((l) => l.tracker_id === mood.id)).toHaveLength(
      0,
    );
    expect(
      getLogsByDate(yesterdayKey).filter((l) => l.tracker_id === mood.id),
    ).toHaveLength(1);

    // Counter should append and decrement via deleteLastLog
    addLog(water.id, '1', today, water.type);
    addLog(water.id, '1', today, water.type);
    expect(getLogsByDate(todayKey).filter((l) => l.tracker_id === water.id)).toHaveLength(
      2,
    );
    deleteLastLog(water.id, todayKey);
    expect(getLogsByDate(todayKey).filter((l) => l.tracker_id === water.id)).toHaveLength(
      1,
    );

    // Boolean clears cleanly for date
    addLog(habit.id, 'true', today, habit.type);
    expect(getLogsByDate(todayKey).filter((l) => l.tracker_id === habit.id)).toHaveLength(
      1,
    );
    deleteBooleanLogsForDate(habit.id, todayKey);
    expect(getLogsByDate(todayKey).filter((l) => l.tracker_id === habit.id)).toHaveLength(
      0,
    );
  });

  it('exports and imports valid backups and rejects malformed JSON', () => {
    const t = addTracker({
      name: 'Sleep',
      type: 'scalar',
      icon: 'bed',
      color: '#673AB7',
      goal: 7,
    });
    addLog(t.id, '8', new Date(), t.type);

    const backup = exportBackupJson();
    clearAllData();
    expect(getTrackers()).toHaveLength(0);

    const restored = importBackupJson(backup);
    expect(restored).toEqual({ trackerCount: 1, logCount: 1 });
    expect(getTrackers()[0].name).toBe('Sleep');
    expect(getTrackers()[0].goal).toBe(7);

    // Next created tracker should get an ID strictly greater than imported max ID
    const next = addTracker({
      name: 'Steps',
      type: 'counter',
      icon: 'run',
      color: '#4CAF50',
    });
    expect(next.id).toBeGreaterThan(t.id);

    expect(() => validateBackupJson('{"trackers": []}')).toThrow();
    expect(() =>
      validateBackupJson(
        JSON.stringify({
          trackers: [{ id: 1, name: 'Bad', type: 'unknown' }],
          logs: [],
        }),
      ),
    ).toThrow();
    expect(() =>
      validateBackupJson(
        JSON.stringify({
          trackers: [
            { id: 1, name: 'Mood', type: 'scalar' },
            { id: 1, name: 'Energy', type: 'scalar' },
          ],
          logs: [],
        }),
      ),
    ).toThrow(/Duplicate tracker ID/);
    expect(() =>
      validateBackupJson(
        JSON.stringify({
          trackers: [
            { id: 1, name: 'Mood', type: 'scalar' },
            { id: 2, name: 'mood', type: 'scalar' },
          ],
          logs: [],
        }),
      ),
    ).toThrow(/Duplicate tracker name/);
    expect(() =>
      validateBackupJson(
        JSON.stringify({
          trackers: [{ id: 1, name: 'Ok', type: 'boolean' }],
          logs: [{ id: 1, tracker_id: 1, value: 'true', timestamp: 'not-a-date' }],
        }),
      ),
    ).toThrow();
    expect(() =>
      validateBackupJson(
        JSON.stringify({
          trackers: [{ id: 1, name: 'Ok', type: 'boolean' }],
          logs: [
            { id: 5, tracker_id: 1, value: 'true', timestamp: '2026-12-10T10:00:00Z' },
            { id: 5, tracker_id: 1, value: 'true', timestamp: '2026-12-11T10:00:00Z' },
          ],
        }),
      ),
    ).toThrow(/Duplicate log ID/);
  });
});
