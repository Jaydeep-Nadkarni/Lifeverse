import { useEffect, useState } from 'react';
import { LoadFailed } from '../components/LoadFailed.jsx';
import { RichText } from '../components/RichText.jsx';
import { Button, Card, ErrorText, Hint, PageHeader } from '../components/ui.jsx';
import { formatDate } from '../lib/dates.js';
import { PILLARS } from '../lib/options.js';
import { formatClock, formatMinutes } from '../lib/time.js';
import { useAction } from '../lib/use-action.js';
import { useResource } from '../lib/use-resource.js';
import { formatWeight } from '../lib/weight.js';
import { Skeleton } from '../skeletons/parts.jsx';
import { QuestionsShape, ReportShape } from '../skeletons/pages.jsx';

const plain = (value) => value.toLocaleString();

function Fact({ name, now, before, format = plain }) {
  if (now === null || now === undefined) return null;
  const isSame = now === before;
  return (
    <li className="rounded-2xl bg-raised px-4 py-3">
      <span className="block text-sm font-bold text-muted">{name}</span>
      <span className="block text-xl font-extrabold">{format(now)}</span>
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
              <dd className="font-semibold break-words whitespace-pre-wrap">{answer}</dd>
            </div>
          ))}
        </dl>
      </details>
      {writtenBy === 'coach' && <Hint>Written by the AI. The numbers come from your records.</Hint>}
    </>
  );
}

function Choices({ id, number, question, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-2.5 flex gap-3">
        <span
          aria-hidden="true"
          className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-extrabold transition ${
            value ? 'bg-star text-ink' : 'bg-raised text-muted'
          }`}
        >
          {number}
        </span>
        <span className="pt-0.5 font-bold">{question}</span>
      </legend>
      <div className="flex flex-wrap gap-2 sm:pl-10">
        {options.map((option) => (
          <label
            key={option}
            className="grid min-h-11 cursor-pointer place-items-center rounded-xl border border-line bg-raised px-4 text-center transition hover:border-muted has-checked:border-star has-checked:bg-star has-checked:font-bold has-checked:text-ink has-focus-visible:ring-3 has-focus-visible:ring-paper"
          >
            <input
              type="radio"
              name={id}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// With the Coach on, its own questions are asked for first. Without an answer the usual ones do.
function useQuestions(request, data) {
  const [questions, setQuestions] = useState(data.canAskBetter ? null : data.questions);
  const { canAskBetter, questions: usual } = data;
  useEffect(() => {
    if (!canAskBetter) return undefined;
    let stopped = false;
    request('/reports/questions', { method: 'POST' })
      .then((answer) => answer.questions)
      .catch(() => usual)
      .then((next) => !stopped && setQuestions(next));
    return () => {
      stopped = true;
    };
  }, [request, canAskBetter, usual]);
  return questions;
}

function Questions({ data, request, onMake }) {
  const questions = useQuestions(request, data);
  const [answers, setAnswers] = useState({});
  const { busy, error, run } = useAction();
  const given = Object.keys(answers).length;
  return (
    <Card
      as="form"
      aria-label="Questions"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => onMake(answers));
      }}
      className="flex flex-col gap-6"
    >
      <div>
        <h2 className="text-xl font-extrabold">Quick check-in</h2>
        <Hint>
          Just tap. The report covers{' '}
          <span className="whitespace-nowrap">{formatDate(data.from)}</span> to{' '}
          <span className="whitespace-nowrap">{formatDate(data.to)}</span>.
        </Hint>
      </div>
      {questions ? (
        questions.map((one, index) => (
          <Choices
            key={one.id}
            {...one}
            number={index + 1}
            value={answers[one.id]}
            onChange={(answer) => setAnswers((all) => ({ ...all, [one.id]: answer }))}
          />
        ))
      ) : (
        <Skeleton label="The Coach is writing your questions…">
          <QuestionsShape />
        </Skeleton>
      )}
      <div className="flex flex-col items-start gap-2">
        <Button type="submit" disabled={busy || given === 0}>
          {busy ? 'Writing your report…' : 'Make my report'}
        </Button>
        {questions && given > 0 && given < questions.length && (
          <Hint>
            {given} of {questions.length} answered. You can leave some out.
          </Hint>
        )}
        <ErrorText>{error}</ErrorText>
        <Hint>
          {data.coachWrites
            ? 'The AI writes the questions and the report, because your Coach is on. It gets your answers and the numbers of your week, but not your weight, your height, your moods or your private goals.'
            : 'It is made from your records, without AI. Turn the Coach on for questions and a report of your own.'}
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
      {asks && <Questions data={data} request={request} onMake={make} />}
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
