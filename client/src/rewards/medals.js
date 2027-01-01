import {
  Building2,
  CalendarCheck,
  CalendarDays,
  CheckCheck,
  Code,
  Dumbbell,
  Gem,
  Milestone,
  Orbit,
  Rocket,
  Satellite,
  Scale,
  Sparkles,
  Sunrise,
  Target,
  Telescope,
  Trophy,
} from 'lucide-react';

// The picture of each badge: an icon, and two colours that it fades between.
const MEDALS = {
  'first-step': [Rocket, '#ffcf7a', '#f17194'],
  regular: [Orbit, '#9bccff', '#7a6df0'],
  'deep-space': [Satellite, '#c9a6ff', '#4d6ff0'],
  strong: [Dumbbell, '#ffb08a', '#e8507f'],
  solver: [Code, '#8fe9d6', '#3f9be0'],
  'problem-hunter': [Telescope, '#a8f0b5', '#2fae9a'],
  'first-focus': [Sunrise, '#ffe08a', '#ff9a56'],
  'deep-focus': [Target, '#ffb3c7', '#a86cf0'],
  'seven-days': [CalendarDays, '#b6e3ff', '#4f9bea'],
  'thirty-days': [CalendarCheck, '#b4f2dc', '#35b58f'],
  'hundred-days': [Trophy, '#ffe9a6', '#dba84a'],
  balanced: [Scale, '#d6c2ff', '#8a7bf0'],
  tidy: [CheckCheck, '#c7f2a4', '#4fb56a'],
  trailblazer: [Milestone, '#ffd0a0', '#e0784f'],
  summit: [Gem, '#a6f0ff', '#3aa6d8'],
  'town-planner': [Building2, '#c3ccff', '#5f78e6'],
};
const OTHER = [Sparkles, '#dfe5ff', '#8a97d8'];

export const medalOf = (code) => MEDALS[code] ?? OTHER;
