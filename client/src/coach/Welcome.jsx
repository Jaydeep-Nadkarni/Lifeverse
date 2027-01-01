import { CalendarCheck, Gauge, Target, Undo2 } from 'lucide-react';
import { Button, Card, ErrorText, Hint } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';
import { Avatar } from './Avatar.jsx';

const ABILITIES = [
  [Target, 'Sets up goals and makes them harder or easier'],
  [CalendarCheck, 'Plans your day and breaks big tasks into steps'],
  [Gauge, 'Chooses how hard each task is. Harder tasks pay more coins'],
  [Undo2, 'Shows everything it did, and you can undo it'],
];

export function Welcome({ onTurnOn }) {
  const { busy, error, run } = useAction();
  return (
    <Card aria-label="Turn on the Coach" className="flex flex-col items-start gap-4">
      <Avatar className="size-16" />
      <h2 className="text-2xl font-extrabold">Meet your Coach</h2>
      <p className="font-semibold">Just tell it what you want. It is off until you turn it on.</p>
      <ul className="flex flex-col gap-3">
        {ABILITIES.map(([Icon, text]) => (
          <li key={text} className="flex items-center gap-3 font-bold">
            <Icon aria-hidden="true" className="size-5 shrink-0 text-star" />
            {text}
          </li>
        ))}
      </ul>
      <Hint>
        For this, LIFEVERSE sends your messages to the AI service Groq, or to OpenRouter when Groq
        is busy. With them go your goals, their progress, the titles of your open tasks, your scores
        of up to the last 30 days, what you asked the Coach to remember, and your BMI if you entered
        your height and weight. For a home workout, your last home workouts are sent too. New task
        titles are also sent to choose their difficulty. Your name, email address, notes and private
        goals are never added.
      </Hint>
      <ErrorText>{error}</ErrorText>
      <Button disabled={busy} onClick={() => run(onTurnOn)}>
        Turn on the Coach
      </Button>
    </Card>
  );
}
