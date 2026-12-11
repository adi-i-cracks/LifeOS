import { beforeEach, describe, expect, it } from 'vitest';
import { subDays } from 'date-fns';
import { addLog, addTracker } from '@/services/database';
import {
  calculateCorrelations,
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
    // 6 active days: Exercise completed on even offsets -> high mood same day, high energy next day, longer journal
    const didExercise = [true, false, true, false, true, false];
    didExercise.forEach((active, idx) => {
      const day = subDays(today, 5 - idx);
      if (active) {
        addLog(exercise.id, 'true', day, exercise.type);
      }
      addLog(mood.id, active ? '9' : '3', day, mood.type);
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
