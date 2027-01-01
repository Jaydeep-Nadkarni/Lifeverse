// The ways a goal can be measured. `fixed` units and targets are not for the user to change.
export const KINDS = [
  { id: 'check', name: 'Yes or no', hint: 'You tick it off.', unit: 'times', value: 1 },
  { id: 'count', name: 'How much', hint: 'You add numbers, such as pages or minutes.', unit: 'pages', value: 10 },
  { id: 'amount', name: 'Save up to a total', hint: 'Adds up day by day, such as money.', unit: '₹', value: 100000 },
  { id: 'camera', name: 'Counted by the camera', hint: 'Push-ups or squats.', unit: 'push-ups', value: 10 },
  { id: 'proof', name: 'Solved problems', hint: 'You send a GitHub link, and the AI checks it.', unit: 'problems', value: 1 },
  { id: 'sessions', name: 'Three check-ins a day', hint: 'One for every 8 hours. Cannot be skipped.', unit: 'check-ins', value: 3 },
  { id: 'gym', name: 'Gym or home', hint: 'At the gym, you write down what you did. On other days, your camera exercises take its place.', unit: 'workout', value: 1 },
  { id: 'wake', name: 'Getting up', hint: 'You check in when you are awake.', unit: 'clock', value: 660 },
];
export const GROWING = ['check', 'count', 'camera', 'wake'];
export const EXERCISES = [
  { id: 'push_up', name: 'Push-ups', unit: 'push-ups' },
  { id: 'squat', name: 'Squats', unit: 'squats' },
];
