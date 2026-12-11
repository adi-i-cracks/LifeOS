import React from 'react';
import {
  Activity,
  Apple,
  Bed,
  Bike,
  BookOpen,
  Brain,
  Briefcase,
  CalendarCheck,
  Camera,
  Clock,
  Coffee,
  Droplets,
  Dumbbell,
  Flame,
  FlaskConical,
  Footprints,
  Frown,
  Gamepad2,
  Globe,
  Heart,
  Leaf,
  Lightbulb,
  Music,
  Phone,
  Pill,
  ShoppingCart,
  Smile,
  Sparkles,
  Star,
  Tag,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  fire: Flame,
  water: Droplets,
  run: Footprints,
  bed: Bed,
  'book-open-variant': BookOpen,
  dumbbell: Dumbbell,
  'food-apple': Apple,
  brain: Brain,
  'calendar-check': CalendarCheck,
  'clock-outline': Clock,
  wallet: Wallet,
  briefcase: Briefcase,
  coffee: Coffee,
  meditation: Sparkles,
  music: Music,
  phone: Phone,
  star: Star,
  heart: Heart,
  'emoticon-happy': Smile,
  'emoticon-sad': Frown,
  bicycle: Bike,
  camera: Camera,
  cart: ShoppingCart,
  earth: Globe,
  flask: FlaskConical,
  'gamepad-variant': Gamepad2,
  leaf: Leaf,
  'lightbulb-on': Lightbulb,
  pill: Pill,
  yoga: Activity,
};

export const TrackerIcon: React.FC<{
  name: string;
  size?: number;
  color?: string;
  className?: string;
}> = ({ name, size = 24, color = 'currentColor', className }) => {
  const Icon = ICON_MAP[name] || Tag;
  return <Icon size={size} color={color} className={className} />;
};
