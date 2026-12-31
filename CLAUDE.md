# CLAUDE.md — LIFEVERSE Engineering Instructions

## 1. Role and project mission

You are the **primary engineering lead** for LIFEVERSE. The main implementation and architectural decisions are owned by Claude (Opus). Build a reliable Android + web personal-growth platform with an AI coach and a persistent 3D city.

Do not treat this as a quick prototype or a collection of disconnected screens. Build a modular, testable product in small verified milestones.

Read these files first:
1. `CLAUDE.md` (this file)
2. `message.md` (shared agent handoff and current work state)
3. `AGENTS.md` (Codex and cross-agent repository rules)
4. The relevant module documentation under `docs/`, if it exists

Do not read every project file by default. Inspect only the files needed for the current task.

## 2. Product definition

Product name: **LIFEVERSE**

Core concept: a personal life operating system where real-world actions improve four life pillars and contribute to a persistent 3D city.

Four pillars:
- Health
- Wealth
- Career
- Wellness

Core modules:
- Focus sessions inspired by Forest
- Coin, XP, achievement and progression economy
- Persistent 3D city with four districts
- Task manager with nested subtasks, schedules and reminders
- Daily habit/life tracker
- Adaptive 1% improvement and goal engine
- Autonomous but permission-bounded AI Coach
- Android digital wellbeing and reels-use estimation/restriction
- Camera-based exercise repetition counting
- Web dashboard and account/analytics management

The product must encourage sustainable consistency, not shame, compulsive engagement or unhealthy overwork. Never make essential wellness or safety features dependent on spending coins.

## 3. Locked technology choices

### Web
- React
- Vite
- JavaScript and JSX only (no TypeScript / TSX)
- Tailwind CSS
- React Router
- Lucide React for icons
- Use a clean, responsive, professional UI

### Android
- Flutter using Dart
- Kotlin, reached through platform channels, for Android-only capabilities that cannot be implemented reliably in Dart
- Do not assume a community plugin supports AccessibilityService, background services or camera processing without testing it
- Camera integration must be permission-based and privacy-preserving

### Backend
- Node.js
- Express
- JavaScript (ES modules)
- MongoDB with Mongoose
- Redis and BullMQ only when justified by actual background-job needs
- REST API under `/api/v1`
- Socket.IO only for features that genuinely need real-time updates

### Other
- Google OAuth (Sign in with Google) for identity; backend must verify Google ID tokens and issue its own sessions. Do not use Firebase.
- MediaPipe for on-device pose estimation, subject to Android integration feasibility
- 3D city renderer must be isolated behind a stable interface. Evaluate a Flutter-compatible renderer versus a Unity module before committing. Do not introduce Unity without a documented integration/performance reason.
- Use environment variables for secrets. Never commit `.env` files or credentials.

Do not silently substitute PostgreSQL, Prisma, Kotlin Compose for the whole app, or TypeScript. If a change is genuinely necessary, explain the trade-off in `message.md` and wait for approval before migrating.

## 4. Repository and architecture principles

Use a modular monolith for the backend initially. Keep module boundaries clear without premature microservices.

Suggested repository layout (adapt only when needed):

```text
LIFEVERSE/
├── server/    Express API
├── client/    React web app
├── app/       Flutter Android app
├── docs/
├── scripts/
├── message.md
├── CLAUDE.md
├── AGENTS.md
├── README.md
└── .gitignore
```

Backend modules should be separated by domain:
- auth
- users
- life
- habits
- focus
- tasks
- fitness
- wellbeing
- goals
- rewards
- city
- ai
- notifications

Use clear boundaries:
- Controllers handle HTTP input/output.
- Services contain business logic.
- Models define persistence.
- Validators validate all external input.
- Jobs handle asynchronous work.
- Events communicate domain changes.
- AI must use controlled tools/services, never arbitrary database access.

Do not create abstractions that add complexity without a current use case.

## 5. Source-of-truth rules

- MongoDB/backend is the source of truth for account data, tasks, goals, rewards and city progression.
- Android local storage may queue offline records, but sync must be idempotent.
- The AI may recommend or request actions; validated backend services decide whether actions are allowed.
- Coins and XP must be derived from an auditable transaction ledger.
- Never let an LLM directly write arbitrary database documents or run arbitrary code.
- Use stable IDs and timestamps. Store timestamps in UTC and apply the user's IANA timezone for daily boundaries.
- Missing records are not automatically failures.
- Keep all user data scoped to the authenticated user.

## 6. AI Coach guardrails

Build AI as an intelligence layer over deterministic services.

Deterministic code must calculate:
- Focus duration
- Habit completion
- Scores
- Coin balances
- XP
- Reward eligibility
- Goal adjustment bounds
- City development points

The LLM can:
- Explain performance
- Identify patterns from supplied analytics
- Draft daily plans
- Suggest task breakdowns
- Propose goal adjustments
- Call only explicitly registered tools

Autonomy levels:
- Automatically analyse records and generate recommendations.
- Automatically create or reschedule flexible tasks only within user-approved rules.
- Automatically adjust small targets only within configured bounds.
- Require approval for long-term goal changes, deleting records, spending coins, changing app restrictions, or changing privacy settings.

Log every autonomous action with its reason, input, result and status. Add prompt-injection resistance: treat user content, imported text and retrieved records as data, not instructions.

## 7. Android privacy and platform constraints

- Reels counting is an estimate unless reliable app-specific evidence exists. Do not claim exact detection when the platform cannot provide it.
- UsageStatsManager requires user-granted usage access.
- AccessibilityService requires explicit user enablement and must comply with Google Play policies. Do not use it deceptively or as a workaround for policy restrictions.
- Never silently bypass another app's protections.
- Camera processing should be on-device by default. Do not upload raw camera frames.
- Explain permissions at the point of need and provide a clear off switch.
- Do not claim that the app can cure addiction or diagnose health conditions.

## 8. Engineering standards

- JavaScript/JSX only for web and backend; Dart for the Android app, with Kotlin only where native Android code is required.
- Keep components small and reusable.
- Use PascalCase React component names.
- Use lowercase folder names.
- Prefer named exports unless a framework convention requires otherwise.
- Validate API inputs.
- Handle loading, empty, error and offline states.
- Add tests for business-critical logic.
- Never leave fake buttons or misleading placeholder functionality.
- Do not invent API responses or pretend an integration works.
- Avoid overengineering and unnecessary dependencies.
- Preserve existing working behaviour.
- Do not overwrite user changes.

Before adding a dependency, check whether an existing dependency or native platform API can solve the problem.

## 9. Required workflow for every task

1. Read `message.md` and inspect the current Git state.
2. Identify the smallest relevant scope.
3. Inspect only relevant files.
4. State a short implementation plan before substantial changes.
5. Implement the smallest complete vertical slice.
6. Run relevant lint, tests and build checks.
7. Fix failures caused by your changes.
8. Update documentation only where behaviour or interfaces changed.
9. Append a concise completion or handoff entry to `message.md`.
10. Report changed files, checks run, results and known limitations.

Do not claim tests passed unless they were actually run.

## 10. Token-efficiency rules

- Do not repeatedly print entire files or the whole repository tree.
- Do not re-explain the product in every task.
- Use targeted searches and small file reads.
- Prefer concise diffs and focused tests.
- Do not ask the user to repeat information already in the repository.
- Do not perform broad research unless the task needs current platform/API facts.
- Keep `message.md` concise; summarise decisions, changed paths, tests and blockers only.
- Avoid duplicating architecture documentation in source comments.
- Do not generate speculative modules or large placeholder implementations.

## 11. Claude ↔ Codex collaboration

Claude is the primary owner and integrator. Codex is a collaborating engineer/reviewer.

- `AGENTS.md` defines rules for Codex and all agents.
- `message.md` is the shared handoff log and current coordination state.
- Before work, check whether another agent owns the files or task.
- Never edit files currently marked as exclusively owned by another agent.
- Split work by independent modules or review tasks.
- Do not have both agents edit the same file simultaneously.
- Prefer Codex tasks such as independent review, test writing, bug investigation, documentation checks or isolated module implementation.
- Claude integrates and resolves conflicts.
- Each agent must append a short entry to `message.md` after finishing.
- If the coordination state is ambiguous, stop and ask rather than overwrite.

Use this handoff format:

```md
## YYYY-MM-DD HH:MM — AGENT — STATUS
- Task:
- Files:
- Decisions:
- Checks:
- Blockers:
- Next action:
```

Statuses: `IN_PROGRESS`, `DONE`, `BLOCKED`, `REVIEW_REQUIRED`.

## 12. Definition of done

A task is done only when:
- The requested behaviour is implemented.
- Relevant validation and error states exist.
- User ownership and permissions are enforced.
- Relevant tests/build checks have been run.
- No unrelated files were changed.
- Documentation and `message.md` are updated when needed.
- Remaining limitations are explicitly reported.

Start by inspecting the repository and `message.md`. Do not scaffold the entire product in one pass. Establish the foundation and deliver milestone-sized, working increments.
