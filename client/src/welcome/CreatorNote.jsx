import { Button, Card, ErrorText } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';

const STORY = [
  'I tried one productivity app after another, and none of them matched what I needed. One tracked my habits, another my tasks, another my workouts, and not one of them saw the whole picture.',
  'So I stopped searching and built my own. LIFEVERSE blocks endless reels, tracks your productivity, counts your workouts through the camera and keeps your habits and tasks in one place, with an AI coach that plans with you and a 3D city that grows with every hour you focus.',
  'It is the tool I always wanted, and I use it every day. This is only the beginning, and you are here early. Now go and build the life you keep thinking about.',
];
const LINKS = [
  {
    name: 'GitHub',
    url: 'https://github.com/Jaydeep-Nadkarni',
    logo: 'M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.23c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.49 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.11-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.01 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .5z',
  },
  {
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/in/jaydeep-nadkarni/',
    logo: 'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05a3.74 3.74 0 0 1 3.37-1.85c3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z',
  },
];

// The words of the person who built LIFEVERSE.
export function CreatorNote({ onSave, onSkip }) {
  const { busy, error, run } = useAction();
  return (
    <Card aria-label="A note from the creator" className="flex w-full animate-pop flex-col gap-6">
      <div>
        <p className="font-bold text-star">A note from the creator</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Why I built this
        </h1>
      </div>
      <div className="flex flex-col gap-4 text-lg leading-relaxed font-medium text-pretty">
        {STORY.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p>
          <span className="block font-display text-2xl font-extrabold">Jaydeep Nadkarni</span>
          <span className="text-sm text-muted">Creator of LIFEVERSE</span>
        </p>
        <ul className="flex gap-2">
          {LINKS.map(({ name, url, logo }) => (
            <li key={name}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-11 items-center gap-2 rounded-full bg-raised px-4 text-sm font-bold transition hover:bg-line"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="size-4.5"
                >
                  <path d={logo} />
                </svg>
                {name}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-col gap-2">
        <Button
          disabled={busy}
          onClick={() => run(() => onSave({ welcomed: true }))}
          className="min-h-13 w-full text-lg"
        >
          {busy ? 'Opening…' : 'Let’s start'}
        </Button>
        {error && (
          <Button variant="quiet" onClick={onSkip}>
            Open LIFEVERSE anyway
          </Button>
        )}
      </div>
    </Card>
  );
}
