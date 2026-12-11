import { addDays, format } from 'date-fns';
import type { Insight, OrbState } from '@/types/lifeos';
import { getLogsSinceDays, getTrackers, safeParseTimestamp } from '@/services/database';

export function calculateCorrelations(): Insight[] {
  const trackers = getTrackers(true);
  if (trackers.length < 2) return [];

  const logs = getLogsSinceDays(60);
  if (logs.length === 0) return [];

  const dataMatrix = new Map<string, Map<number, number>>();

  logs.forEach((log) => {
    try {
      const localDate = safeParseTimestamp(log.timestamp);
      const dateKey = format(localDate, 'yyyy-MM-dd');

      if (!dataMatrix.has(dateKey)) {
        dataMatrix.set(dateKey, new Map());
      }

      const tracker = trackers.find((t) => t.id === log.tracker_id);
      if (!tracker) return;

      let val = 0;
      if (tracker.type === 'text') {
        val = log.value ? log.value.trim().split(/\s+/).filter(Boolean).length : 0;
      } else if (log.value === 'true') {
        val = 1;
      } else if (log.value === 'false') {
        val = 0;
      } else {
        val = parseFloat(log.value || '0');
      }

      const trackerData = dataMatrix.get(dateKey)!;
      if (tracker.type === 'counter') {
        trackerData.set(tracker.id, (trackerData.get(tracker.id) || 0) + val);
      } else {
        trackerData.set(tracker.id, val);
      }
    } catch (e) {
      console.error('Error parsing log in analysis:', e);
    }
  });

  const dates = Array.from(dataMatrix.keys()).sort();
  if (dates.length < 5) return [];

  const insights: Insight[] = [];

  // For boolean trackers, unlogged active tracking days count as 0 (not completed)
  // so that boolean habits have variance and correlate properly with other trackers.
  const getPairs = (
    tA: { id: number; type: string },
    tB: { id: number; type: string },
    lag: 0 | 1,
  ) => {
    const arrA: number[] = [];
    const arrB: number[] = [];

    dates.forEach((dateStr) => {
      const dateA = dateStr;
      const dateB =
        lag === 0
          ? dateStr
          : format(addDays(safeParseTimestamp(dateStr), 1), 'yyyy-MM-dd');

      if (dataMatrix.has(dateA) && dataMatrix.has(dateB)) {
        const rawA = dataMatrix.get(dateA)!.get(tA.id);
        const rawB = dataMatrix.get(dateB)!.get(tB.id);

        const valA = rawA !== undefined ? rawA : tA.type === 'boolean' ? 0 : undefined;
        const valB = rawB !== undefined ? rawB : tB.type === 'boolean' ? 0 : undefined;

        if (valA !== undefined && valB !== undefined) {
          arrA.push(valA);
          arrB.push(valB);
        }
      }
    });

    return { arrA, arrB };
  };

  const hasVariance = (arr: number[]) => {
    if (arr.length === 0) return false;
    const first = arr[0];
    return arr.some((v) => v !== first);
  };

  for (let i = 0; i < trackers.length; i++) {
    for (let j = 0; j < trackers.length; j++) {
      if (i === j) continue;

      const tA = trackers[i];
      const tB = trackers[j];

      if (i < j) {
        const { arrA, arrB } = getPairs(tA, tB, 0);
        if (arrA.length >= 5 && hasVariance(arrA) && hasVariance(arrB)) {
          const r = calculatePearson(arrA, arrB);
          if (Math.abs(r) > 0.5) {
            insights.push({
              trackerA: tA,
              trackerB: tB,
              score: r,
              type: r > 0 ? 'Positive' : 'Negative',
              lag: 0,
              description: generateDescription(tA, tB, r, 0),
            });
          }
        }
      }

      const { arrA: arrALag, arrB: arrBLag } = getPairs(tA, tB, 1);
      if (arrALag.length >= 5 && hasVariance(arrALag) && hasVariance(arrBLag)) {
        const r = calculatePearson(arrALag, arrBLag);
        if (Math.abs(r) > 0.5) {
          insights.push({
            trackerA: tA,
            trackerB: tB,
            score: r,
            type: r > 0 ? 'Positive' : 'Negative',
            lag: 1,
            description: generateDescription(tA, tB, r, 1),
          });
        }
      }
    }
  }

  return insights.sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
}

export function getOrbState(): OrbState {
  const trackers = getTrackers(true);
  const trackerMap = new Map(trackers.map((t) => [t.id, t]));
  const logs = getLogsSinceDays(3)
    .map((l) => {
      const t = trackerMap.get(l.tracker_id);
      return t ? { ...l, type: t.type, name: t.name } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (logs.length === 0) {
    return { moodColor: '#9E9E9E', pulseSpeed: 4000, label: 'Quiet' };
  }

  const wellBeingLogs = logs.filter((l) =>
    ['mood', 'energy', 'sleep'].includes(l.name.toLowerCase()),
  );

  let avgWellBeing = 5;
  if (wellBeingLogs.length > 0) {
    const sum = wellBeingLogs.reduce((acc, log) => {
      let val = 0;
      if (log.value === 'true') val = 10;
      else if (log.value === 'false') val = 0;
      else val = parseFloat(log.value) || 0;
      return acc + val;
    }, 0);
    avgWellBeing = sum / wellBeingLogs.length;
  }

  let moodColor = '#9E9E9E';
  let stateLabel = 'Balanced';

  if (avgWellBeing > 7) {
    moodColor = '#4CAF50';
    stateLabel = 'Positive';
  } else if (avgWellBeing < 4) {
    moodColor = '#F44336';
    stateLabel = 'Stressed';
  } else {
    moodColor = '#2196F3';
    stateLabel = 'Balanced';
  }

  const activityLogs = logs.filter((l) => l.type === 'counter');
  const activityCount = activityLogs.length;

  let pulseSpeed = 4000;
  if (activityCount > 10) {
    pulseSpeed = 1000;
    stateLabel = 'Very Active';
  } else if (activityCount > 5) {
    pulseSpeed = 2000;
    if (stateLabel === 'Balanced') stateLabel = 'Active';
  }

  return { moodColor, pulseSpeed, label: stateLabel };
}

export function generateWeeklyStory(): string {
  const trackers = getTrackers(true);
  const trackerMap = new Map(trackers.map((t) => [t.id, t]));
  const logs = getLogsSinceDays(7)
    .map((l) => {
      const t = trackerMap.get(l.tracker_id);
      return t ? { ...l, type: t.type, name: t.name } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const datesWithData = new Set(
    logs.map((l) => format(safeParseTimestamp(l.timestamp), 'yyyy-MM-dd')),
  );

  if (datesWithData.size < 5) {
    return 'Track more data to discover patterns. We need at least 5 days of overlapping logs for statistical analysis.';
  }

  const coreMetrics = logs.filter((l) =>
    ['mood', 'energy', 'productivity'].includes(l.name.toLowerCase()),
  );

  let theme = 'Balanced';
  if (coreMetrics.length > 0) {
    const values = coreMetrics.map((l) => {
      if (l.value === 'true') return 10;
      if (l.value === 'false') return 0;
      return parseFloat(l.value) || 0;
    });
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const variance =
      values.length > 1
        ? values.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / values.length
        : 0;

    if (avg > 7) theme = 'Thriving';
    else if (avg < 4) theme = 'Survival Mode';
    else if (variance > 4) theme = 'Rollercoaster';
  }

  let heroMetric = 'consistency';
  let maxCount = 0;

  trackers.forEach((t) => {
    const tLogs = logs.filter((l) => l.tracker_id === t.id);
    let score = 0;
    if (t.type === 'counter') {
      score = tLogs.reduce((acc, l) => acc + (parseFloat(l.value) || 0), 0);
    } else {
      score = tLogs.length;
    }

    if (score > maxCount) {
      maxCount = score;
      heroMetric = t.name;
    }
  });

  const dayScores = new Map<string, number>();
  logs.forEach((l) => {
    const dateKey = format(safeParseTimestamp(l.timestamp), 'EEEE');
    let val = 0;
    if (l.type === 'scalar') val = parseFloat(l.value) || 0;
    else if (l.value === 'true') val = 10;

    dayScores.set(dateKey, (dayScores.get(dateKey) || 0) + val);
  });

  let bestDay = 'the weekend';
  let maxDayScore = -1;
  dayScores.forEach((score, day) => {
    if (score > maxDayScore) {
      maxDayScore = score;
      bestDay = day;
    }
  });

  return `This week was a ${theme}. You stayed consistent with ${heroMetric}, and your peak performance was on ${bestDay}.`;
}

function calculatePearson(x: number[], y: number[]): number {
  const n = x.length;
  if (n === 0) return 0;

  let sumX = 0,
    sumY = 0,
    sumXY = 0,
    sumX2 = 0,
    sumY2 = 0;

  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumY += y[i];
    sumXY += x[i] * y[i];
    sumX2 += x[i] * x[i];
    sumY2 += y[i] * y[i];
  }

  const num = n * sumXY - sumX * sumY;
  const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));

  if (den === 0) return 0;
  return num / den;
}

function generateDescription(
  tA: { name: string; type: string },
  tB: { name: string; type: string },
  r: number,
  lag: number,
): string {
  const relationship = r > 0 ? 'High' : 'Low';
  const effect = r > 0 ? 'High' : 'Low';
  const time = lag === 0 ? 'on the same day' : 'the next day';

  const labelA = tA.type === 'text' ? `${tA.name} (Word Count)` : tA.name;
  const labelB = tB.type === 'text' ? `${tB.name} (Word Count)` : tB.name;

  return `${relationship} ${labelA} often correlates with ${effect} ${labelB} ${time}.`;
}
