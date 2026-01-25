import { SQLiteDatabase } from 'expo-sqlite';
import { format, parseISO, startOfDay, subDays, eachDayOfInterval } from 'date-fns';

export interface CorrelationResult {
  trackerA: { id: number; name: string; icon: string; color: string };
  trackerB: { id: number; name: string; icon: string; color: string };
  coefficient: number;
}

export async function calculateCorrelations(db: SQLiteDatabase): Promise<CorrelationResult[]> {
  const trackers = await db.getAllAsync<{ id: number; name: string; type: string; icon: string; color: string }>(
    "SELECT * FROM trackers"
  );
  
  if (trackers.length < 2) return [];

  // Get logs for the last 60 days to have enough data points
  const logs = await db.getAllAsync<{ tracker_id: number; value: string; timestamp: string }>(
    "SELECT tracker_id, value, timestamp FROM logs WHERE date(timestamp) >= date('now', '-60 days') ORDER BY timestamp ASC"
  );

  if (logs.length === 0) return [];

  // Group logs by date and tracker
  const dateMap = new Map<string, Map<number, number>>();
  
  logs.forEach(log => {
    try {
      const localDate = parseISO(log.timestamp.includes(' ') && !log.timestamp.includes('T') ? log.timestamp.replace(' ', 'T') : log.timestamp);
      const dateKey = format(localDate, 'yyyy-MM-dd');
      
      if (!dateMap.has(dateKey)) {
        dateMap.set(dateKey, new Map());
      }
      
      const tracker = trackers.find(t => t.id === log.tracker_id);
      if (!tracker) return;

      let val = 0;
      if (log.value === 'true') val = 1;
      else if (log.value === 'false') val = 0;
      else val = parseFloat(log.value || '0');

      const trackerData = dateMap.get(dateKey)!;
      if (tracker.type === 'counter') {
        trackerData.set(tracker.id, (trackerData.get(tracker.id) || 0) + val);
      } else {
        trackerData.set(tracker.id, val);
      }
    } catch (e) {
      console.error("Error parsing log in analysis:", e);
    }
  });

  const dates = Array.from(dateMap.keys()).sort();
  if (dates.length < 5) return []; // Need at least 5 days of data for any meaningful correlation

  const results: CorrelationResult[] = [];

  // Calculate correlations for every pair of trackers
  for (let i = 0; i < trackers.length; i++) {
    for (let j = i + 1; j < trackers.length; j++) {
      const tA = trackers[i];
      const tB = trackers[j];

      const dataA: number[] = [];
      const dataB: number[] = [];

      dates.forEach(date => {
        const dayData = dateMap.get(date)!;
        // Only include days where at least one of them has data? 
        // Or include all days and assume 0 for missing? 
        // For correlations, it's safer to only use days where we have some data.
        if (dayData.has(tA.id) || dayData.has(tB.id)) {
          dataA.push(dayData.get(tA.id) || 0);
          dataB.push(dayData.get(tB.id) || 0);
        }
      });

      if (dataA.length < 5) continue;

      const coefficient = getPearsonCorrelation(dataA, dataB);
      
      if (Math.abs(coefficient) > 0.4) { // Using 0.4 as threshold for "Significant"
        results.push({
          trackerA: { id: tA.id, name: tA.name, icon: tA.icon, color: tA.color },
          trackerB: { id: tB.id, name: tB.name, icon: tB.icon, color: tB.color },
          coefficient
        });
      }
    }
  }

  // Sort by strongest correlation
  return results.sort((a, b) => Math.abs(b.coefficient) - Math.abs(a.coefficient));
}

function getPearsonCorrelation(x: number[], y: number[]): number {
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
