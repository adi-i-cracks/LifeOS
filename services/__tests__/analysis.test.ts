import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-sqlite', () => ({
  openDatabaseSync: vi.fn(() => ({
    execAsync: vi.fn(),
    runAsync: vi.fn(),
    getAllAsync: vi.fn(),
    getFirstAsync: vi.fn(),
    withTransactionAsync: vi.fn(),
  })),
}));
vi.mock('expo-file-system/legacy', () => ({}));
vi.mock('expo-sharing', () => ({}));
vi.mock('expo-document-picker', () => ({}));
vi.mock('expo-updates', () => ({}));
vi.mock('react-native', () => ({ Alert: { alert: vi.fn() } }));

import { calculateTrackerStreaks, isTrackerDayCompleted } from '@/services/analysis';
import {
  safeParseTimestamp,
  validateBackupJson,
  type Log,
  type Tracker,
} from '@/services/database';

describe('analysis & database helpers', () => {
  it('parses both ISO and SQLite-style timestamps safely', () => {
    expect(Number.isNaN(safeParseTimestamp('2026-12-10T09:00:00.000Z').getTime())).toBe(
      false,
    );
    expect(Number.isNaN(safeParseTimestamp('2026-12-10 09:00:00').getTime())).toBe(false);
    expect(Number.isNaN(safeParseTimestamp('').getTime())).toBe(true);
  });

  it('evaluates daily completion for boolean, counter, scalar, and text trackers', () => {
    expect(
      isTrackerDayCompleted({ type: 'boolean', goal: 0 }, [
        { id: 1, tracker_id: 1, value: 'true', timestamp: '2026-12-10T08:00:00Z' },
      ]),
    ).toBe(true);

    expect(
      isTrackerDayCompleted({ type: 'counter', goal: 8 }, [
        { id: 1, tracker_id: 2, value: '3', timestamp: '2026-12-10T08:00:00Z' },
        { id: 2, tracker_id: 2, value: '5', timestamp: '2026-12-10T12:00:00Z' },
      ]),
    ).toBe(true);

    expect(
      isTrackerDayCompleted({ type: 'counter', goal: 8 }, [
        { id: 1, tracker_id: 2, value: '3', timestamp: '2026-12-10T08:00:00Z' },
      ]),
    ).toBe(false);

    expect(
      isTrackerDayCompleted({ type: 'scalar', goal: 7 }, [
        { id: 1, tracker_id: 3, value: '6', timestamp: '2026-12-10T08:00:00Z' },
      ]),
    ).toBe(false);

    expect(
      isTrackerDayCompleted({ type: 'text', goal: 0 }, [
        { id: 1, tracker_id: 4, value: '  ', timestamp: '2026-12-10T08:00:00Z' },
      ]),
    ).toBe(false);
  });

  it('calculates current and best streaks accurately', () => {
    const tracker: Tracker = {
      id: 1,
      name: 'Workout',
      type: 'boolean',
      icon: 'dumbbell',
      color: '#4CAF50',
      goal: 1,
      archived: 0,
    };
    const logs: Log[] = [
      { id: 1, tracker_id: 1, value: 'true', timestamp: '2026-12-01T10:00:00' },
      { id: 2, tracker_id: 1, value: 'true', timestamp: '2026-12-02T10:00:00' },
      { id: 3, tracker_id: 1, value: 'true', timestamp: '2026-12-03T10:00:00' },
      { id: 4, tracker_id: 1, value: 'true', timestamp: '2026-12-09T10:00:00' },
      { id: 5, tracker_id: 1, value: 'true', timestamp: '2026-12-10T10:00:00' },
    ];

    const streaks = calculateTrackerStreaks(
      tracker,
      logs,
      new Date('2026-12-10T12:00:00'),
    );
    expect(streaks).toEqual({ currentStreak: 2, bestStreak: 3, completedDays: 5 });
  });

  it('rejects duplicate tracker names and invalid timestamps in backup JSON', () => {
    const valid = validateBackupJson(
      JSON.stringify({
        trackers: [
          {
            id: 1,
            name: 'Mood',
            type: 'scalar',
            icon: 'emoticon-happy',
            color: '#9C27B0',
            goal: -2,
          },
        ],
        logs: [{ id: 1, tracker_id: 1, value: '8', timestamp: '2026-12-10T09:00:00Z' }],
      }),
    );
    expect(valid.trackers[0].goal).toBe(0);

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
  });
});
