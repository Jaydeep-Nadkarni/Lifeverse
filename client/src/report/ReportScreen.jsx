import { useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { RichText } from '../components/RichText.jsx';
import { Button, Card, ErrorText, FIELD, Hint, LABEL, PageHeader, Segments } from '../components/ui.jsx';
import { formatDate } from '../lib/dates.js';
import { PILLARS } from '../lib/options.js';
import { formatClock, formatMinutes } from '../lib/time.js';
import { useAction } from '../lib/use-action.js';
import { useResource } from '../lib/use-resource.js';
import { formatWeight } from '../lib/weight.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { ReportShape } from '../skeletons/pages.jsx';

const plain = (value) => value.toLocaleString();

function Fact({ name, now, before, format = plain }) {
  if (now === null || now === undefined) return null;
  const isSame = now === before;
  return (
    <li className="rounded-2xl bg-raised px-4 py-3">
      <span className="block text-sm font-bold text-muted">{name}</span>
      <span className="block text-xl font-extrabold tabular-nums">{format(now)}</span>
      {before !== null && before !== undefined && (
        <span className="text-sm font-semibold text-muted">
          {isSame ? 'as the week before' : `${format(before)} before`}
        </span>
      )}
    </li>
  );
}

function Report({ report, unit }) {
  const { facts, answers, writtenBy } = report;
  return (
    <>
      <RichText text={report.text} />
      <ul aria-label="Numbers" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Fact name="Overall" {...facts.overall} />
        {facts.areas.map(({ pillar, now, before }) => (
          <Fact
            key={pillar}
            name={PILLARS.find(({ id }) => id === pillar).name}
            now={now}
            before={before}
          />
        ))}
        <Fact name="Points" {...facts.points} />
        <Fact name="Goals done" {...facts.goalsDone} />
        <Fact name="Tasks done" {...facts.tasksDone} />
        <Fact name="Focused" {...facts.focusMinutes} format={formatMinutes} />
        <Fact name="Got up" {...facts.wakeMinutes} format={formatClock} />
        <Fact name="Weight" {...facts.weightKg} format={(kg) => formatWeight(kg, unit)} />
      </ul>
      <details>
        <summary className="font-extrabold">What you answered</summary>
        <dl className="mt-3 flex flex-col gap-3">
          {answers.map(({ id, question, answer }) => (
            <div key={id}>
              <dt className="text-sm font-bold text-muted">{question}</dt>
              <dd className="font-semibold break-words whitespace-pre-wrap">
                {id === 'energy' ? `${answer} of 5` : answer}
              </dd>
            </div>
          ))}
        </dl>
      </details>
      {writtenBy === 'coach' && <Hint>Written by the AI. The numbers come from your records.</Hint>}
    </>
  );
}

function Questions({ data, onMake }) {
  const [answers, setAnswers] = useState({});
  const { busy, error, run } = useAction();
  const set = (id, answer) => setAnswers((all) => ({ ...all, [id]: answer }));
  const given = Object.fromEntries(
    Object.entries(answers).filter(([, answer]) => answer.trim() !== ''),
  );
  return (
    <Card
      as="form"
      aria-label="Questions"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => onMake(given));
      }}
      className="flex flex-col gap-5"
    >
      <div>
        <h2 className="text-xl font-extrabold">How was your week?</h2>
        <Hint>
          {formatDate(data.from)} to {formatDate(data.to)}. Answer what you like, at least one.
        </Hint>
      </div>
      {data.questions.map(({ id, question, options }) =>
        options ? (
          <div key={id} className="flex flex-col gap-1.5">
            <p className="text-sm font-bold">{question}</p>
            <Segments
              label={question}
              options={options.map((option) => ({ value: option, label: option }))}
              value={answers[id]}
              onChange={(value) => set(id, value)}
            />
            <Hint>1 is very little, 5 is a lot.</Hint>
          </div>
        ) : (
          <label key={id} className={LABEL}>
            {question}
            <textarea
              rows={2}
              maxLength={500}
              value={answers[id] ?? ''}
              onChange={(event) => set(id, event.target.value)}
              className={FIELD}
            />
          </label>
        ),
      )}
      <div className="flex flex-col items-start gap-2">
        <Button type="submit" disabled={busy || Object.keys(given).length === 0}>
          {busy ? 'Writing your report…' : 'Make my report'}
        </Button>
        <ErrorText>{error}</ErrorText>
        <Hint>
          {data.coachWrites
            ? 'The AI writes it, because your Coach is on. It gets these answers and the numbers of your week, but not your weight, your moods or your private goals.'
            : 'It is made from your records, without AI. Turn the Coach on if the AI should write it.'}
        </Hint>
      </div>
    </Card>
  );
}

const covers = (report, { to }) => report?.to === to;

export function ReportScreen({ request, unit }) {
  const { state, reload, retry } = useResource(request, '/reports');
  const [again, setAgain] = useState(false);
  if (state.status === 'loading') {
    return (
      <Skeleton label="Loading your reports…">
        <ReportShape />
      </Skeleton>
    );
  }
  if (state.status === 'failed') return <LoadFailed message={state.message} onRetry={retry} />;

  const { data } = state;
  const [latest, ...earlier] = data.reports;
  const asks = again || !covers(latest, data);
  async function make(answers) {
    await request('/reports', { method: 'POST', body: { answers } });
    setAgain(false);
    reload();
  }
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Weekly report">
        {!asks && (
          <Button variant="secondary" size="sm" onClick={() => setAgain(true)}>
            Answer again
          </Button>
        )}
      </PageHeader>
      {asks && <Questions data={data} onMake={make} />}
      {latest && (
        <Card aria-label="Latest report" className="flex flex-col gap-4">
          <h2 className="text-xl font-extrabold">
            {formatDate(latest.from)} to {formatDate(latest.to)}
          </h2>
          <Report report={latest} unit={unit} />
        </Card>
      )}
      {earlier.length > 0 && (
        <section aria-label="Earlier reports" className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold">Earlier weeks</h2>
          {earlier.map((report) => (
            <details key={report.id} className="card rounded-3xl p-5">
              <summary className="font-extrabold">
                {formatDate(report.from)} to {formatDate(report.to)}
              </summary>
              <div className="mt-4 flex flex-col gap-4">
                <Report report={report} unit={unit} />
              </div>
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
