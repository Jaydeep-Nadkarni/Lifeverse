import {
  Bot,
  Building2,
  ChartColumn,
  Clapperboard,
  ClipboardList,
  Dumbbell,
  Gift,
  ListTodo,
  Sun,
  Target,
  Timer,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { inApp } from '../phone/bridge.js';

// On a phone these are always visible. The others are on the menu page.
export const MAIN = [
  { to: '/', label: 'Today', icon: Sun },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/focus', label: 'Timer', icon: Timer },
  { to: '/coach', label: 'Coach', icon: Bot },
];
const MORE = [
  { to: '/progress', label: 'Growth', icon: ChartColumn, hint: 'See how you change' },
  { to: '/report', label: 'Report', icon: ClipboardList, hint: 'Your week, looked at' },
  { to: '/gym', label: 'Gym', icon: Dumbbell, hint: 'All your workouts' },
  { to: '/tasks', label: 'Tasks', icon: ListTodo, hint: 'What needs doing' },
  { to: '/city', label: 'City', icon: Building2, hint: 'What you have built' },
  { to: '/rewards', label: 'Rewards', icon: Gift, hint: 'Coins and badges' },
  { to: '/invite', label: 'Invite', icon: UserPlus, hint: 'Friends get 100 coins' },
  { to: '/profile', label: 'Profile', icon: UserRound, hint: 'You and your settings' },
];
// Only the Android app can count them.
const REELS = { to: '/reels', label: 'Reels', icon: Clapperboard, hint: 'Counter and limit' };

export const moreLinks = () => (inApp() ? [REELS, ...MORE] : MORE);
