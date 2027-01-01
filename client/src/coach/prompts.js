import {
  BatteryLow,
  Brain,
  CalendarCheck,
  CalendarClock,
  ListTree,
  NotebookPen,
  Target,
  TrendingUp,
} from 'lucide-react';

// `send` goes off at once. `start` only fills in the beginning, for the user to finish.
export const PROMPTS = [
  {
    label: 'Plan my day',
    icon: CalendarCheck,
    send: 'Look at my goals and open tasks, and plan my day in a sensible order.',
  },
  { label: 'Log progress', icon: NotebookPen, start: 'Today I ' },
  {
    label: 'Review my week',
    icon: TrendingUp,
    send: 'How was my week? Tell me what went well and one thing to change.',
  },
  { label: 'Break it down', icon: ListTree, start: 'Break this into small steps: ' },
  { label: 'New goal', icon: Target, start: 'Set me up with a goal for ' },
  {
    label: 'Move overdue tasks',
    icon: CalendarClock,
    send: 'Move my overdue tasks to days that fit better.',
  },
  {
    label: 'Low energy',
    icon: BatteryLow,
    send: 'I have little energy today. What is the least that still counts?',
  },
  { label: 'Remember this', icon: Brain, start: 'Remember that ' },
];
