export const POPULAR_ICONS = [
  'fire',
  'water',
  'run',
  'bed',
  'book-open-variant',
  'dumbbell',
  'food-apple',
  'brain',
  'calendar-check',
  'clock-outline',
  'wallet',
  'briefcase',
  'coffee',
  'meditation',
  'music',
  'phone',
  'star',
  'heart',
  'emoticon-happy',
  'emoticon-sad',
  'bicycle',
  'camera',
  'cart',
  'earth',
  'flask',
  'gamepad-variant',
  'leaf',
  'lightbulb-on',
  'pill',
  'yoga',
] as const;

export const TRACKER_COLORS = [
  '#F44336',
  '#E91E63',
  '#9C27B0',
  '#673AB7',
  '#3F51B5',
  '#2196F3',
  '#03A9F4',
  '#00BCD4',
  '#009688',
  '#4CAF50',
  '#8BC34A',
  '#CDDC39',
  '#FFEB3B',
  '#FFC107',
  '#FF9800',
  '#FF5722',
] as const;

export interface StarterTemplate {
  name: string;
  type: 'boolean' | 'counter' | 'scalar' | 'text';
  icon: string;
  color: string;
  goal: number;
  subtitle: string;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    name: 'Mood',
    type: 'scalar',
    icon: 'emoticon-happy',
    color: '#9C27B0',
    goal: 7,
    subtitle: '1–10 daily mood check-in',
  },
  {
    name: 'Water',
    type: 'counter',
    icon: 'water',
    color: '#03A9F4',
    goal: 8,
    subtitle: '8 glasses daily goal',
  },
  {
    name: 'Workout',
    type: 'boolean',
    icon: 'dumbbell',
    color: '#4CAF50',
    goal: 1,
    subtitle: 'Daily movement habit',
  },
  {
    name: 'Sleep Quality',
    type: 'scalar',
    icon: 'bed',
    color: '#3F51B5',
    goal: 7,
    subtitle: '1–10 restfulness rating',
  },
  {
    name: 'Reading',
    type: 'counter',
    icon: 'book-open-variant',
    color: '#FF9800',
    goal: 20,
    subtitle: '20 pages daily goal',
  },
  {
    name: 'Daily Journal',
    type: 'text',
    icon: 'lightbulb-on',
    color: '#E91E63',
    goal: 0,
    subtitle: 'Short evening reflection',
  },
];
