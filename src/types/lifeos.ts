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

export interface Insight {
  trackerA: { id: number; name: string; icon: string; color: string; type: string };
  trackerB: { id: number; name: string; icon: string; color: string; type: string };
  score: number;
  type: 'Positive' | 'Negative';
  lag: 0 | 1;
  description: string;
}

export interface OrbState {
  moodColor: string;
  pulseSpeed: number;
  label: string;
}

export type TabId = 'trackers' | 'history' | 'stats' | 'insights' | 'settings';
