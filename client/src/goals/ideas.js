const count = (value, unit) => ({ kind: 'count', target: { value, unit } });
const check = { kind: 'check', target: { value: 1, unit: 'times' } };

// Goals to add with one tap. Everything about them can be changed afterwards.
export const IDEAS = [
  { pillar: 'health', title: 'Drink water', ...count(8, 'glasses') },
  { pillar: 'health', title: 'Walk', ...count(20, 'minutes'), grows: true },
  { pillar: 'health', title: 'Stretch', ...count(5, 'minutes'), grows: true },
  { pillar: 'health', title: 'Eat fruit or vegetables', ...count(3, 'portions') },
  { pillar: 'wealth', title: 'Write down what I spent', ...check },
  { pillar: 'wealth', title: 'No impulse buying', ...check },
  { pillar: 'career', title: 'Study', ...count(30, 'minutes'), grows: true },
  { pillar: 'career', title: 'Practise a skill', ...count(15, 'minutes'), grows: true },
  { pillar: 'career', title: 'Apply for something', ...check, timesPerWeek: 2 },
  { pillar: 'wellness', title: 'Meditate', ...count(5, 'minutes'), grows: true },
  { pillar: 'wellness', title: 'No phone before sleep', ...check },
  { pillar: 'wellness', title: 'Three good things', ...count(3, 'things') },
  { pillar: 'wellness', title: 'Call someone', ...check, timesPerWeek: 2 },
];
