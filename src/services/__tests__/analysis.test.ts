import { beforeEach, describe, expect, it } from 'vitest';
import { subDays } from 'date-fns';
import { addLog, addTracker, getAllLogs } from '@/services/database';
import {
  calculateCorrelations,
  calculateTrackerStreaks,
  generateWeeklyStory,
  getOrbState,
} from '@/services/analysis';

describe('analysis engine', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('detects same-day and next-day correlations including boolean 0-baseline and text word counts', () => {
    const exercise = addTracker({
      name: 'Exercise',
      type: 'boolean',
      icon: 'dumbbell',
      color: '#4CAF50',
    });
    const mood = addTracker({
      name: 'Mood',
      type: 'scalar',
      icon: 'emoticon-happy',
      color: '#2196F3',
    });
    const stress = addTracker({
      name: 'Stress',
      type: 'scalar',
      icon: 'fire',
      color: '#F44336',
    });
    const energyNextDay = addTracker({
      name: 'Energy',
      type: 'scalar',
      icon: 'fire',
      color: '#FF9800',
    });
    const journal = addTracker({
      name: 'Journal',
      type: 'text',
      icon: 'book-open-variant',
      color: '#9C27B0',
    });

    const today = new Date();
    // 6 active days: Exercise completed on even offsets -> high mood, low stress, high energy next day, longer journal
    const didExercise = [true, false, true, false, true, false];
    didExercise.forEach((active, idx) => {
      const day = subDays(today, 5 - idx);
      if (active) {
        addLog(exercise.id, 'true', day, exercise.type);
      }
      addLog(mood.id, active ? '9' : '3', day, mood.type);
      addLog(stress.id, active ? '2' : '8', day, stress.type);
      addLog(
        journal.id,
        active ? 'one two three four five six seven eight' : 'short',
        day,
        journal.type,
      );

      // Next-day energy boosted when previous day had exercise
      if (idx > 0) {
        const prevActive = didExercise[idx - 1];
        addLog(energyNextDay.id, prevActive ? '9' : '2', day, energyNextDay.type);
      }
    });

    const insights = calculateCorrelations();
    expect(insights.length).toBeGreaterThan(0);

    const sameDayBoolMood = insights.find(
      (i) =>
        i.lag === 0 &&
        ((i.trackerA.id === exercise.id && i.trackerB.id === mood.id) ||
          (i.trackerA.id === mood.id && i.trackerB.id === exercise.id)),
    );
    expect(sameDayBoolMood).toBeDefined();
    expect(sameDayBoolMood?.type).toBe('Positive');
    expect(sameDayBoolMood?.score).toBeCloseTo(1, 5);

    const negativeInsight = insights.find(
      (i) =>
        i.lag === 0 &&
        ((i.trackerA.id === exercise.id && i.trackerB.id === stress.id) ||
          (i.trackerA.id === stress.id && i.trackerB.id === exercise.id)),
    );
    expect(negativeInsight).toBeDefined();
    expect(negativeInsight?.type).toBe('Negative');
    expect(negativeInsight?.description).toMatch(/^High .* often correlates with Low /);

    const laggedExerciseEnergy = insights.find(
      (i) =>
        i.lag === 1 &&
        i.trackerA.id === exercise.id &&
        i.trackerB.id === energyNextDay.id,
    );
    expect(laggedExerciseEnergy).toBeDefined();
    expect(laggedExerciseEnergy?.type).toBe('Positive');

    const journalMood = insights.find(
      (i) =>
        i.lag === 0 &&
        ((i.trackerA.id === journal.id && i.trackerB.id === mood.id) ||
          (i.trackerA.id === mood.id && i.trackerB.id === journal.id)),
    );
    expect(journalMood).toBeDefined();
    expect(journalMood?.score).toBeCloseTo(1, 5);
  });

  it('computes current and best streaks respecting goals and yesterday grace window', () => {
    const water = addTracker({
      name: 'Water',
      type: 'counter',
      icon: 'water',
      color: '#03A9F4',
      goal: 8,
    });

    const today = new Date();
    // Older 3-day streak (days -7, -6, -5)
    addLog(water.id, '8', subDays(today, 7), water.type);
    addLog(water.id, '9', subDays(today, 6), water.type);
    addLog(water.id, '8', subDays(today, 5), water.type);

    // Day -4 below goal (only 4 glasses) breaks streak
    addLog(water.id, '4', subDays(today, 4), water.type);

    // Active 2-day streak ending yesterday (days -2 and -1) — today not logged yet
    addLog(water.id, '5', subDays(today, 2), water.type);
    addLog(water.id, '3', subDays(today, 2), water.type); // sums to 8
    addLog(water.id, '10', subDays(today, 1), water.type);

    const summary = calculateTrackerStreaks(water, getAllLogs(), today);
    expect(summary).toEqual({
      currentStreak: 2,
      bestStreak: 3,
      completedDays: 5,
    });

    // Logging goal today advances currentStreak to 3
    addLog(water.id, '8', today, water.type);
    const updatedSummary = calculateTrackerStreaks(water, getAllLogs(), today);
    expect(updatedSummary.currentStreak).toBe(3);
    expect(updatedSummary.bestStreak).toBe(3);

    // Order-independence check for scalar logs (reversed log array should still pick latest rating)
    const mood = addTracker({
      name: 'Mood',
      type: 'scalar',
      icon: 'emoticon-happy',
      color: '#9C27B0',
      goal: 7,
    });
    const logs = [
      {
        id: 1,
        tracker_id: mood.id,
        value: '8',
        timestamp: new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
          18,
          0,
        ).toISOString(),
      },
      {
        id: 2,
        tracker_id: mood.id,
        value: '4',
        timestamp: new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
          8,
          0,
        ).toISOString(),
      },
    ];
    expect(calculateTrackerStreaks(mood, logs, today).currentStreak).toBe(1);
  });

  it('computes SoulOrb mood and activity states across recent logs', () => {
    expect(getOrbState()).toEqual({
      moodColor: '#9E9E9E',
      pulseSpeed: 4000,
      label: 'Quiet',
    });

    const mood = addTracker({
      name: 'Mood',
      type: 'scalar',
      icon: 'emoticon-happy',
      color: '#4CAF50',
    });
    const steps = addTracker({
      name: 'Steps',
      type: 'counter',
      icon: 'run',
      color: '#2196F3',
    });

    const today = new Date();
    addLog(mood.id, '9', today, mood.type);
    expect(getOrbState().label).toBe('Positive');
    expect(getOrbState().moodColor).toBe('#4CAF50');

    addLog(mood.id, '2', today, mood.type);
    expect(getOrbState().label).toBe('Stressed');
    expect(getOrbState().moodColor).toBe('#F44336');

    addLog(mood.id, '5', today, mood.type);
    for (let i = 0; i < 11; i++) {
      addLog(steps.id, '1', today, steps.type);
    }
    const activeOrb = getOrbState();
    expect(activeOrb.pulseSpeed).toBe(1000);
    expect(activeOrb.label).toBe('Very Active');
  });

  it('generates weekly story once at least 5 days of logs exist', () => {
    const mood = addTracker({
      name: 'Mood',
      type: 'scalar',
      icon: 'emoticon-happy',
      color: '#4CAF50',
    });

    const today = new Date();
    for (let i = 0; i < 3; i++) {
      addLog(mood.id, '8', subDays(today, i), mood.type);
    }
    expect(generateWeeklyStory()).toContain('at least 5 days');

    for (let i = 3; i < 5; i++) {
      addLog(mood.id, '9', subDays(today, i), mood.type);
    }
    const story = generateWeeklyStory();
    expect(story).toContain('Thriving');
    expect(story).toContain('Mood');
  });
});
