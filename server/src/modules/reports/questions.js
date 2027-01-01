const SCALE = ['1', '2', '3', '4', '5'];
// How many goals are asked about by name.
const LOW_SHARE = 0.5;
const MIN_DAYS = 3;

/**
 * What the report asks. Most is the same each week, so that answers can be compared. One or two
 * depend on how the goals went. A private goal is never named.
 */
export function buildQuestions({ pillars }, privateIds) {
  const goals = pillars
    .flatMap((area) => area.goals)
    .filter(({ id, scheduled }) => !privateIds.has(id) && scheduled >= MIN_DAYS)
    .map((goal) => ({ ...goal, share: goal.completed / goal.scheduled }));
  const hardest = goals.toSorted((a, b) => a.share - b.share)[0];
  const best = goals.toSorted((a, b) => b.share - a.share)[0];
  return [
    { id: 'energy', question: 'How much energy did you have this week?', options: SCALE },
    { id: 'proud', question: 'What are you proud of?' },
    ...(hardest && hardest.share < LOW_SHARE
      ? [
          {
            id: 'hardest',
            question: `“${hardest.title}” was done on ${hardest.completed} of ${hardest.scheduled} days. What would make it easier?`,
          },
        ]
      : []),
    ...(best && best.share >= LOW_SHARE && best !== hardest
      ? [{ id: 'best', question: `“${best.title}” went well. What helped?` }]
      : []),
    { id: 'next', question: 'What matters most to you next week?' },
  ];
}
