import { SQLiteDatabase } from 'expo-sqlite';
import { format, parseISO, addDays, subDays, startOfDay } from 'date-fns';

export interface Insight {
  trackerA: { id: number; name: string; icon: string; color: string; type: string };
  trackerB: { id: number; name: string; icon: string; color: string; type: string };
  score: number; // The correlation 'r'
  type: 'Positive' | 'Negative';
  lag: 0 | 1; // 0 = Same Day, 1 = Next Day Effect
  description: string; // "High Exercise leads to High Energy the next day."
}

export interface OrbState {
  moodColor: string;
  pulseSpeed: number;
  label: string;
}

export async function calculateCorrelations(db: SQLiteDatabase): Promise<Insight[]> {
  const trackers = await db.getAllAsync<{ id: number; name: string; type: string; icon: string; color: string }>(
    "SELECT * FROM trackers"
  );
  
  if (trackers.length < 2) return [];

  // Get logs for the last 60 days
  const logs = await db.getAllAsync<{ tracker_id: number; value: string; timestamp: string }>(
    "SELECT tracker_id, value, timestamp FROM logs WHERE date(timestamp) >= date('now', '-60 days') ORDER BY timestamp ASC"
  );

  if (logs.length === 0) return [];

  // Group logs by date and tracker
  // Matrix: Date (YYYY-MM-DD) -> { TrackerID: Value }
  const dataMatrix = new Map<string, Map<number, number>>();
  
  logs.forEach(log => {
    try {
      const localDate = parseISO(log.timestamp.includes(' ') && !log.timestamp.includes('T') ? log.timestamp.replace(' ', 'T') : log.timestamp);
      const dateKey = format(localDate, 'yyyy-MM-dd');
      
      if (!dataMatrix.has(dateKey)) {
        dataMatrix.set(dateKey, new Map());
      }
      
      const tracker = trackers.find(t => t.id === log.tracker_id);
      if (!tracker) return;

      let val = 0;
      if (tracker.type === 'text') {
        val = log.value ? log.value.trim().split(/\s+/).length : 0;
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
      console.error("Error parsing log in analysis:", e);
    }
  });

  const dates = Array.from(dataMatrix.keys()).sort();
  if (dates.length < 5) return []; // Reverted to 5

  const insights: Insight[] = [];

  // Helper to get data arrays for Pearson
  const getPairs = (tAId: number, tBId: number, lag: 0 | 1) => {
    const arrA: number[] = [];
    const arrB: number[] = [];

    dates.forEach(dateStr => {
      const dateA = dateStr;
      const dateB = lag === 0 ? dateStr : format(addDays(parseISO(dateStr), 1), 'yyyy-MM-dd');

      if (dataMatrix.has(dateA) && dataMatrix.has(dateB)) {
        const valA = dataMatrix.get(dateA)!.get(tAId);
        const valB = dataMatrix.get(dateB)!.get(tBId);

        if (valA !== undefined && valB !== undefined) {
          arrA.push(valA);
          arrB.push(valB);
        }
      }
    });

    return { arrA, arrB };
  };

  // Helper to check for zero variance (all values identical)
  const hasVariance = (arr: number[]) => {
    if (arr.length === 0) return false;
    const first = arr[0];
    return arr.some(v => v !== first);
  };

  // Iterate through every unique pair of Trackers (A vs B)
  for (let i = 0; i < trackers.length; i++) {
    for (let j = 0; j < trackers.length; j++) {
      if (i === j) continue;

      const tA = trackers[i];
      const tB = trackers[j];

      // Scenario 1: Same Day (Lag 0)
      if (i < j) {
        const { arrA, arrB } = getPairs(tA.id, tB.id, 0);
        if (arrA.length >= 5 && hasVariance(arrA) && hasVariance(arrB)) { // Reverted to 5
          const r = calculatePearson(arrA, arrB);
          if (Math.abs(r) > 0.5) { // Reverted to 0.5
            insights.push({
              trackerA: tA,
              trackerB: tB,
              score: r,
              type: r > 0 ? 'Positive' : 'Negative',
              lag: 0,
              description: generateDescription(tA, tB, r, 0)
            });
          }
        }
      }

      // Scenario 2: Next Day (Lag 1)
      const { arrA: arrALag, arrB: arrBLag } = getPairs(tA.id, tB.id, 1);
      if (arrALag.length >= 5 && hasVariance(arrALag) && hasVariance(arrBLag)) { // Reverted to 5
        const r = calculatePearson(arrALag, arrBLag);
        if (Math.abs(r) > 0.5) { // Reverted to 0.5
          insights.push({
            trackerA: tA,
            trackerB: tB,
            score: r,
            type: r > 0 ? 'Positive' : 'Negative',
            lag: 1,
            description: generateDescription(tA, tB, r, 1)
          });
        }
      }
    }
  }

  return insights.sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
}

export async function getOrbState(db: SQLiteDatabase): Promise<OrbState> {
  // Look at last 3 days
  const logs = await db.getAllAsync<{ tracker_id: number; value: string; timestamp: string; type: string; name: string }>(
    `SELECT l.*, t.type, t.name 
     FROM logs l 
     JOIN trackers t ON l.tracker_id = t.id 
     WHERE date(l.timestamp) >= date('now', '-3 days')`
  );

  if (logs.length === 0) {
    return { moodColor: '#9E9E9E', pulseSpeed: 4000, label: 'Quiet' };
  }

  // Color Logic: Mood, Energy, Sleep
  const wellBeingLogs = logs.filter(l => 
    ['mood', 'energy', 'sleep'].includes(l.name.toLowerCase())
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
    moodColor = '#4CAF50'; // Green
    stateLabel = 'Positive';
  } else if (avgWellBeing < 4) {
    moodColor = '#F44336'; // Red
    stateLabel = 'Stressed';
  } else {
    moodColor = '#2196F3'; // Blue
    stateLabel = 'Balanced';
  }

  // Speed Logic: Activity (Counters)
  const activityLogs = logs.filter(l => l.type === 'counter');
  const activityCount = activityLogs.length;

  let pulseSpeed = 4000; // Default slow
  if (activityCount > 10) {
    pulseSpeed = 1000; // Fast
    stateLabel = 'Very Active';
  } else if (activityCount > 5) {
    pulseSpeed = 2000; // Moderate
    if (stateLabel === 'Balanced') stateLabel = 'Active';
  }

  return { moodColor, pulseSpeed, label: stateLabel };
}

export async function generateWeeklyStory(db: SQLiteDatabase): Promise<string> {
  // Get logs for the last 7 days
  const logs = await db.getAllAsync<{ tracker_id: number; value: string; timestamp: string; type: string; name: string }>(
    `SELECT l.*, t.type, t.name 
     FROM logs l 
     JOIN trackers t ON l.tracker_id = t.id 
     WHERE date(l.timestamp) >= date('now', '-7 days')`
  );

  const datesWithData = new Set(logs.map(l => format(parseISO(l.timestamp.includes(' ') && !l.timestamp.includes('T') ? l.timestamp.replace(' ', 'T') : l.timestamp), 'yyyy-MM-dd')));
  
  if (datesWithData.size < 5) { // Reverted to 5
    return "Track more data to discover patterns. We need at least 5 days of overlapping logs for statistical analysis.";
  }

  // 1. Identify the 'Theme'
  const coreMetrics = logs.filter(l => 
    ['mood', 'energy', 'productivity'].includes(l.name.toLowerCase())
  );

  let theme = "Balanced";
  if (coreMetrics.length > 0) {
    const values = coreMetrics.map(l => {
        if (l.value === 'true') return 10;
        if (l.value === 'false') return 0;
        return parseFloat(l.value) || 0;
    });
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    
    // Variance check
    const variance = values.length > 1 ? values.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / values.length : 0;

    if (avg > 7) theme = "Thriving";
    else if (avg < 4) theme = "Survival Mode";
    else if (variance > 4) theme = "Rollercoaster";
  }

  // 2. Find the 'Hero Metric' (Highest streak or total count)
  const trackers = await db.getAllAsync<{ id: number; name: string; type: string }>("SELECT id, name, type FROM trackers");
  let heroMetric = "consistency";
  let maxCount = 0;

  trackers.forEach(t => {
    const tLogs = logs.filter(l => l.tracker_id === t.id);
    let score = 0;
    if (t.type === 'counter') {
      score = tLogs.reduce((acc, l) => acc + (parseFloat(l.value) || 0), 0);
    } else {
      score = tLogs.length; // Frequency for non-counters
    }

    if (score > maxCount) {
      maxCount = score;
      heroMetric = t.name;
    }
  });

  // 3. Find the 'Best Day' (Highest sum of scalar ratings)
  const dayScores = new Map<string, number>();
  logs.forEach(l => {
    const dateKey = format(parseISO(l.timestamp.includes(' ') && !l.timestamp.includes('T') ? l.timestamp.replace(' ', 'T') : l.timestamp), 'EEEE'); // Day name
    let val = 0;
    if (l.type === 'scalar') val = parseFloat(l.value) || 0;
    else if (l.value === 'true') val = 10;
    
    dayScores.set(dateKey, (dayScores.get(dateKey) || 0) + val);
  });

  let bestDay = "the weekend";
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

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;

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

function generateDescription(tA: any, tB: any, r: number, lag: number): string {
  const relationship = r > 0 ? 'High' : 'Low';
  const effect = r > 0 ? 'High' : 'Low';
  const time = lag === 0 ? 'on the same day' : 'the next day';
  
  const labelA = tA.type === 'text' ? `${tA.name} (Word Count)` : tA.name;
  const labelB = tB.type === 'text' ? `${tB.name} (Word Count)` : tB.name;

  return `${relationship} ${labelA} often correlates with ${effect} ${labelB} ${time}.`;
}
