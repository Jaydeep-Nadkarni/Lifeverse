import { Card, PageHeader, PillarIcon } from '../components/ui.jsx';
import { DAY_BARS, PILLARS } from '../lib/options.js';
import { Bone, Line, Skeleton, times } from './parts.jsx';
import { CityShape, MountainShape, TowerShape, WorldsShape } from './scenes.jsx';

// The shape of every page and of the parts that load by themselves. They follow the layout of the
// real ones, so change both together.

const TITLE = 'text-xl font-extrabold';
const SMALL_TITLE = 'text-lg font-extrabold';

const Choices = () => <Bone className="h-11 w-44 rounded-xl" />;

const AreaTitle = ({ id, name, children }) => (
  <div className="flex items-center gap-3">
    <PillarIcon pillar={id} />
    <h2 className={TITLE}>{name}</h2>
    {children}
  </div>
);

// Today. The numbers of goals are those a new user starts with.
const GOALS_PER_AREA = { health: 3, wealth: 1, career: 1, wellness: 3 };

const TodayGoal = () => (
  <li className="flex flex-col gap-3 py-4">
    <div className="flex items-center gap-3">
      <Bone className="size-9" />
      <Line className="w-32" />
      <Line size="sm" className="ml-auto w-16" />
    </div>
    <Bone className="h-2.5 w-full" />
    <Bone className="h-11 w-36 rounded-xl" />
  </li>
);

export const TodayShape = () => (
  <div className="flex flex-col gap-5">
    <div>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Bone className="my-1 h-7 w-48 sm:h-8" />
          <Line className="w-48 sm:w-60" />
          <Line className="w-14 sm:hidden" />
        </div>
        <div className="flex shrink-0 gap-2">
          <Bone className="size-11 rounded-xl" />
          <Bone className="size-11 rounded-xl" />
        </div>
      </div>
      <div className="h-80 sm:h-[27rem]">
        <MountainShape />
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {DAY_BARS.map(({ id, name }) => (
          <li key={id} className="card rounded-2xl px-4 py-3">
            <span className="font-extrabold" style={{ color: `var(--color-${id})` }}>
              {name}
            </span>
            <Bone className="mt-2 h-1.5" />
          </li>
        ))}
      </ul>
      <div className="card mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-2xl px-4 py-3">
        <Line className="w-44" />
        <Line className="w-32" />
      </div>
    </div>
    <div className="gap-5 *:mb-5 *:break-inside-avoid md:columns-2">
      {PILLARS.map(({ id, name }) => (
        <Card key={id}>
          <AreaTitle id={id} name={name} />
          <ul className="-mb-4 divide-y divide-line/60">
            {times(GOALS_PER_AREA[id], (index) => (
              <TodayGoal key={index} />
            ))}
          </ul>
        </Card>
      ))}
    </div>
  </div>
);

export const GoalsShape = () => (
  <div className="flex flex-col gap-5">
    <PageHeader title="Goals">
      <Bone className="h-11 w-32 rounded-xl" />
    </PageHeader>
    <Line size="sm" className="w-96" />
    <div className="grid gap-5 lg:grid-cols-2">
      {PILLARS.map(({ id, name }) => (
        <Card key={id}>
          <AreaTitle id={id} name={name}>
            <Line size="sm" className="ml-auto w-14" />
          </AreaTitle>
          <ul className="mt-1 divide-y divide-line/60">
            {times(GOALS_PER_AREA[id], (index) => (
              <li key={index} className="flex items-center gap-3 py-4">
                <Bone className="size-9" />
                <div className="min-w-0 flex-1">
                  <Line className="w-32" />
                  <Line size="sm" className="w-44" />
                  <Line size="sm" className="w-28" />
                </div>
                <Bone className="size-10 rounded-xl" />
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  </div>
);

// Timer

export const FocusCityShape = () => (
  <Card className="flex flex-col gap-4 overflow-hidden">
    <div>
      <h2 className={TITLE}>Your focus city</h2>
      <Line size="sm" className="w-96" />
      <Line size="sm" className="sm:hidden" />
      <Line size="sm" className="w-24 sm:hidden" />
    </div>
    <div className="-mx-5 h-80 sm:-mx-6 sm:h-[28rem]">
      <CityShape />
    </div>
    <div className="flex flex-col gap-3">
      <Line className="w-56" />
      <Bone className="h-2.5" />
      <div className="flex flex-wrap gap-2">
        {['w-24', 'w-28', 'w-36', 'w-44', 'w-36', 'w-40'].map((width, index) => (
          <Bone key={index} className={`h-7 ${width}`} />
        ))}
      </div>
    </div>
  </Card>
);

export const FocusStatsShape = () => (
  <Card className="flex flex-col gap-5">
    <div className="flex items-center gap-4">
      <Bone className="size-14 rounded-2xl" />
      <div>
        <h2 className="font-extrabold text-muted">Total focused time</h2>
        <Bone className="my-1.5 h-8 w-44 sm:my-2 sm:h-11" />
      </div>
    </div>
    <Line size="sm" className="w-36" />
    <div className="grid grid-cols-3 gap-2">
      {times(3, (index) => (
        <Bone key={index} className="h-16 rounded-2xl" />
      ))}
    </div>
  </Card>
);

const BARS = [35, 60, 25, 80, 50, 95, 45];

export const DayBarsShape = () => (
  <div className="flex flex-col gap-2">
    <div className="flex justify-between gap-4">
      <Line className="w-28" />
      <Line size="sm" className="w-32" />
    </div>
    <div className="mx-auto flex aspect-[514/132] w-full max-w-2xl items-end justify-around border-b border-line pr-[6%]">
      {BARS.map((height) => (
        <Bone
          key={height}
          className="w-[6%] rounded-t-md rounded-b-none"
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
    <Line size="sm" className="w-28" />
  </div>
);

export const TimerShape = () => (
  <div className="flex flex-col gap-5">
    <PageHeader title="Timer">
      <Line className="w-28" />
    </PageHeader>
    <div className="card rounded-3xl p-5 sm:p-8">
      <div className="grid items-center gap-x-6 lg:grid-cols-2">
        <div className="h-48 sm:h-80 lg:h-[26rem]">
          <TowerShape />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-col gap-4 sm:gap-6">
          <div className="flex flex-col items-center">
            <Bone className="my-2 h-20 w-48 rounded-3xl" />
            <Line className="mt-3 w-64" />
          </div>
          <div>
            <Bone className="my-4 h-4" />
            <div className="h-5" />
          </div>
          <div className="grid grid-cols-4 gap-2">
            {times(4, (index) => (
              <Bone key={index} className="h-10" />
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <Bone className="h-12 rounded-xl" />
            <div className="flex gap-2">
              <Bone className="h-8 w-16" />
              <Bone className="h-8 w-20" />
            </div>
          </div>
          <Bone className="h-14 rounded-xl" />
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Bone className="h-12 w-44" />
        <Bone className="h-9 w-32 rounded-xl" />
      </div>
    </div>
    <FocusCityShape />
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <FocusStatsShape />
      <Card className="flex flex-col gap-5">
        <Choices />
        <DayBarsShape />
      </Card>
    </div>
  </div>
);

// Coach

export const CoachLogShape = () => (
  <ul className="divide-y divide-line">
    {times(3, (index) => (
      <li key={index} className="py-3">
        <Line className="w-4/5" />
        <Line size="sm" className="w-1/2" />
      </li>
    ))}
  </ul>
);

export const CoachShape = () => (
  <div className="flex flex-col gap-5">
    <PageHeader title="Coach">
      <Bone className="h-11 w-64 rounded-xl" />
    </PageHeader>
    <div className="grid grid-cols-4 gap-2">
      {PILLARS.map(({ id, name }) => (
        <div key={id} className="card flex flex-col items-center gap-1 rounded-2xl px-1 py-3">
          <PillarIcon pillar={id} className="size-8 rounded-lg" />
          <span className="text-xs font-bold text-muted">{name}</span>
          <Bone className="h-4.5 w-8 rounded" />
        </div>
      ))}
    </div>
    <div className="flex items-start gap-2.5">
      <Bone className="size-9 shrink-0" />
      <div className="card w-full max-w-[40rem] rounded-3xl rounded-tl-lg px-4 py-3">
        <Line className="w-5/6" />
        <Line className="w-2/3" />
        <Line className="w-3/4" />
      </div>
    </div>
    <Bone className="h-11 w-1/2 self-end rounded-3xl rounded-br-lg" />
    <div className="flex items-start gap-2.5">
      <Bone className="size-9 shrink-0" />
      <Bone className="h-24 w-3/4 rounded-3xl rounded-tl-lg" />
    </div>
    <div className="flex gap-2 overflow-hidden">
      {times(5, (index) => (
        <Bone key={index} className="h-9 w-32 shrink-0" />
      ))}
    </div>
    <Bone className="h-14 rounded-[1.75rem]" />
  </div>
);

// Growth

const GROWTH_DAYS = 7;

export const GrowthShape = () => (
  <div className="grid gap-5 md:grid-cols-2">
    {PILLARS.map(({ id, name }) => (
      <Card key={id} className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <Bone className="grid size-20 place-items-center bg-transparent ring-8 ring-line/70 ring-inset" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <PillarIcon pillar={id} className="size-8 rounded-lg" />
              <h2 className={TITLE}>{name}</h2>
            </div>
            <Line size="sm" className="w-36" />
          </div>
        </div>
        <ul className="flex flex-col gap-5">
          {times(GOALS_PER_AREA[id], (index) => (
            <li key={index} className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-3">
                <Line className="w-28" />
                <Line size="sm" className="w-24" />
              </div>
              <div className="flex gap-0.5">
                {times(GROWTH_DAYS, (day) => (
                  <Bone key={day} className="h-7 min-w-0 flex-1 rounded-md" />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    ))}
  </div>
);

export const WebShape = () => (
  <Card className="flex flex-col gap-4">
    <div>
      <h2 className={TITLE}>Your balance</h2>
      <Line size="sm" className="w-72" />
    </div>
    <div className="grid items-center gap-6 md:grid-cols-2">
      <Bone
        className="mx-auto aspect-square w-full max-w-72 rounded-none"
        style={{ clipPath: 'polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)' }}
      />
      <div className="flex flex-col gap-3">
        {times(6, (index) => (
          <div key={index} className="flex items-center gap-3">
            <Bone className="size-8 rounded-lg" />
            <Line className="w-24" />
            <Line className="ml-auto w-9" />
          </div>
        ))}
      </div>
    </div>
  </Card>
);

export const HeatShape = () => (
  <Card className="flex flex-col gap-3">
    <div>
      <h2 className={TITLE}>Your year</h2>
      <Line size="sm" className="w-72" />
    </div>
    <Line className="w-64" />
    <div
      aria-hidden="true"
      className="h-32 animate-pulse rounded-md sm:h-36"
      style={{
        background:
          'conic-gradient(from 90deg at 3px 3px, transparent 90deg, var(--color-raised) 0) 0 0 / 1rem 1rem',
      }}
    />
    <Line size="sm" className="w-56" />
  </Card>
);

export const WeightShape = () => (
  <Card className="flex flex-col gap-3">
    <h2 className={TITLE}>Weight</h2>
    <Line className="w-56" />
    <Bone className="h-44 rounded-2xl" />
  </Card>
);

export const QuestionsShape = () => (
  <div className="flex flex-col gap-6">
    {times(5, (index) => (
      <div key={index} className="flex flex-col gap-2.5">
        <div className="flex gap-3">
          <Bone className="size-7" />
          <Line className="w-64" />
        </div>
        <div className="flex flex-wrap gap-2 sm:pl-10">
          {times(4, (option) => (
            <Bone key={option} className="h-11 w-24 rounded-xl" />
          ))}
        </div>
      </div>
    ))}
  </div>
);

export const GymShape = () => (
  <div className="flex flex-col gap-5">
    <PageHeader title="Gym history" />
    <Line size="sm" className="w-40" />
    {times(3, (day) => (
      <Card key={day} className="flex flex-col gap-4">
        <Line className="w-48" />
        {times(3, (index) => (
          <div key={index} className="flex justify-between">
            <Line size="sm" className="w-32" />
            <Line size="sm" className="w-16" />
          </div>
        ))}
      </Card>
    ))}
  </div>
);

export const ReportShape = () => (
  <div className="flex flex-col gap-5">
    <PageHeader title="Weekly report" />
    <Card className="flex flex-col gap-5">
      <div>
        <h2 className={TITLE}>Quick check-in</h2>
        <Line size="sm" className="w-72" />
      </div>
      <QuestionsShape />
      <Bone className="h-11 w-40 rounded-xl" />
    </Card>
  </div>
);

export const MoodShape = () => (
  <Card className="flex flex-col gap-4">
    <div>
      <h2 className={TITLE}>How your days felt</h2>
      <Line size="sm" className="w-72" />
    </div>
    <div className="flex h-24 items-end justify-between gap-1">
      {BARS.map((height) => (
        <Bone
          key={height}
          className="max-w-8 min-w-0 flex-1 rounded-md"
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  </Card>
);

// Tasks

export const TasksShape = () => (
  <Card>
    <ul className="divide-y divide-line">
      {['w-52', 'w-36', 'w-44', 'w-60'].map((width) => (
        <li key={width} className="flex items-start gap-3 py-3">
          <Bone className="mt-0.5 size-5 rounded-md" />
          <div className="min-w-0 flex-1">
            <Line className={width} />
            <Line size="sm" className="w-28" />
          </div>
          <Bone className="size-9 rounded-xl" />
        </li>
      ))}
    </ul>
  </Card>
);

// City

export const DistrictsShape = () => (
  <div className="flex flex-col gap-5">
    <div className="h-[24rem] rounded-3xl border border-line/50 bg-ink/35 sm:h-[30rem]">
      <WorldsShape />
    </div>
    <Line size="sm" className="w-[36rem]" />
    <ul className="grid gap-5 sm:grid-cols-2">
      {PILLARS.map(({ id, name }) => (
        <Card key={id} as="li" className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <PillarIcon pillar={id} />
            <div>
              <h2 className="font-extrabold">{name}</h2>
              <Line size="sm" className="w-32" />
            </div>
            <Bone className="ml-auto h-9 w-16 rounded-xl" />
          </div>
          <Bone className="h-2.5" />
          <Line size="sm" className="w-40" />
        </Card>
      ))}
    </ul>
  </div>
);

// Rewards

const ACHIEVEMENTS = 16;

export const AchievementsShape = () => (
  <ul className="grid gap-3 sm:grid-cols-2">
    {times(ACHIEVEMENTS, (index) => (
      <li key={index} className="flex items-center gap-3 rounded-2xl bg-raised/40 p-3">
        <Bone className="size-14" />
        <div className="min-w-0 flex-1">
          <Line className="w-32" />
          <Line size="sm" className="w-44" />
          <Line size="sm" className="w-full" />
        </div>
      </li>
    ))}
  </ul>
);

export const HistoryShape = () => (
  <ul className="mt-1 divide-y divide-line">
    {times(4, (index) => (
      <li key={index} className="flex justify-between gap-4 py-3">
        <div>
          <Line className="w-40" />
          <Line size="sm" className="w-28" />
        </div>
        <div className="flex flex-col items-end">
          <Line className="w-16" />
          <Line size="sm" className="w-12" />
        </div>
      </li>
    ))}
  </ul>
);

export const RewardsShape = () => (
  <div className="flex flex-col gap-5">
    <PageHeader title="Rewards" />
    <div className="grid gap-5 sm:grid-cols-2">
      <Card>
        <h2 className="font-extrabold text-muted">Coins</h2>
        <Bone className="my-1 h-10 w-32" />
      </Card>
      <Card>
        <h2 className="font-extrabold text-muted">Level</h2>
        <Bone className="my-1 h-10 w-24" />
        <Bone className="mt-3 h-3" />
        <Line size="sm" className="w-48" />
      </Card>
    </div>
    <Card className="flex flex-col gap-4">
      <h2 className={TITLE}>Achievements</h2>
      <AchievementsShape />
    </Card>
    <Card>
      <h2 className={SMALL_TITLE}>History</h2>
      <HistoryShape />
    </Card>
  </div>
);

const ProfileShape = () => (
  <div className="flex max-w-2xl flex-col gap-6">
    <PageHeader title="Profile" />
    <Card className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <Bone className="size-24" />
        <div className="flex-1">
          <Line size="lg" className="w-40" />
          <Line className="w-full max-w-64" />
        </div>
      </div>
      <Bone className="h-36 rounded-2xl sm:h-[4.75rem]" />
    </Card>
    <Card className="flex flex-col gap-5">
      {times(3, (index) => (
        <div key={index} className="flex flex-col gap-1.5">
          <Line size="sm" className="w-24" />
          <Bone className="h-12 rounded-xl" />
        </div>
      ))}
      <Bone className="h-11 w-36 rounded-xl" />
    </Card>
  </div>
);

const Titled = ({ title, children }) => (
  <div className="flex flex-col gap-5">
    <PageHeader title={title}>
      <Choices />
    </PageHeader>
    {children}
  </div>
);

export const ReelsShape = () => (
  <div className="flex flex-col gap-5">
    <PageHeader title="Reels and Shorts" />
    <Card className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <Bone className="h-16 w-20" />
        <div>
          <Line className="w-24" />
          <Bone className="my-1 h-9 w-36" />
          <Line className="w-16" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Bone className="h-[4.25rem] rounded-2xl" />
        <Bone className="h-[4.25rem] rounded-2xl" />
      </div>
    </Card>
    <Card className="flex items-center justify-between gap-4">
      <div>
        <Line className="w-44" />
        <Line size="sm" className="w-36" />
      </div>
      <Bone className="h-8 w-14" />
    </Card>
    <Card className="flex items-center justify-between gap-4">
      <div>
        <Line className="w-48" />
        <Line size="sm" className="w-40" />
      </div>
      <Bone className="h-8 w-14" />
    </Card>
    <Card className="flex flex-col gap-3">
      <h2 className={TITLE}>Last 7 days</h2>
      <ul className="divide-y divide-line/60">
        {times(7, (index) => (
          <li key={index} className="flex justify-between gap-3 py-2.5">
            <Line className="w-32" />
            <Line className="w-24" />
          </li>
        ))}
      </ul>
    </Card>
  </div>
);

const MenuShape = () => (
  <div className="flex flex-col gap-5">
    <PageHeader title="Menu" />
    <Bone className="h-24 rounded-3xl" />
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {times(8, (index) => (
        <Bone key={index} className="h-32 rounded-3xl" />
      ))}
    </div>
  </div>
);

export const InviteShape = () => (
  <div className="flex max-w-2xl flex-col gap-5">
    <PageHeader title="Invite friends" />
    <Bone className="h-72 rounded-3xl" />
    <Bone className="h-44 rounded-3xl" />
  </div>
);

const PAGES = {
  '/': <TodayShape />,
  '/goals': <GoalsShape />,
  '/focus': <TimerShape />,
  '/coach': <CoachShape />,
  '/progress': (
    <Titled title="Growth">
      <WebShape />
      <HeatShape />
      <GrowthShape />
    </Titled>
  ),
  '/report': <ReportShape />,
  '/gym': <GymShape />,
  '/tasks': (
    <div className="flex flex-col gap-5">
      <PageHeader title="Tasks" />
      <Choices />
      <TasksShape />
    </div>
  ),
  '/city': (
    <Titled title="Your city">
      <FocusCityShape />
    </Titled>
  ),
  '/menu': <MenuShape />,
  '/invite': <InviteShape />,
  '/rewards': <RewardsShape />,
  '/reels': <ReelsShape />,
  '/profile': <ProfileShape />,
};

// For the moment before the app knows who is signed in. An unknown address opens Today.
export const PageSkeleton = ({ path }) => (
  <Skeleton label="Loading your profile…">{PAGES[path] ?? PAGES['/']}</Skeleton>
);
