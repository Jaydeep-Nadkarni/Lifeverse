# LIFEVERSE — Shared Agent Message & Handoff Log

> Shared coordination file for Claude Code (primary) and Codex (collaborator).
> Keep this file concise. Do not use it as a transcript or duplicate the PRD.

## Project state

- **Product:** LIFEVERSE
- **Platforms:** Android app + responsive web app
- **Web:** React, Vite, Tailwind, JSX
- **Android:** Flutter, Dart; Kotlin through platform channels where required
- **Backend:** Node.js, Express, MongoDB/Mongoose
- **Primary AI/implementation lead:** Claude Opus
- **Collaborator:** Codex
- **Current milestone:** M0 foundation committed; M1 is next (`docs/ROADMAP.md`)
- **Current branch:** `codex-local-date` holds all M0 work; not merged to `main` yet

## Product invariants

1. Four life pillars: Health, Wealth, Career, Wellness.
2. Focus sessions contribute to rewards and city development.
3. The city is persistent and has four corresponding districts.
4. Tasks, habits, focus, fitness and wellbeing feed the Life Engine.
5. AI recommendations are grounded in deterministic analytics.
6. AI autonomy is permission-bounded and audited.
7. Coins and XP use an auditable, idempotent transaction ledger.
8. Camera processing is on-device by default.
9. Reels counting must be described as an estimate when exact detection is unavailable.
10. Missing data is not automatically a failed habit.

## Current shared task ownership

| Agent | Task | Files/modules | Status |
|---|---|---|---|
| Claude | M1 step 2: token verification, users, `/auth/session`, `/me` | `server/src/app.js`, `server/src/http/**`, `server/src/modules/{auth,users}/**` and their tests | WAITING on decisions below |
| Codex | M1 step 1: local-date module (spec below) | `server/src/shared/local-date.js`, `server/test/local-date.test.js` only (moved from `apps/api/`) | READY |

Before editing, agents must update this table with a narrow task and owned paths. Do not assign overlapping paths.

## Decisions log

- Use JavaScript and JSX for web and backend.
- Use React + Vite + Tailwind for web.
- Use Flutter (Dart) for Android; Kotlin is allowed for native Android capabilities. Decided by the user on 2026-12-31, replacing React Native before any mobile code existed.
- Use Express + MongoDB/Mongoose for backend.
- Three self-contained folders: `server/`, `client/` (React web) and `app/` (Flutter). Each has its own dependencies and env. No npm workspaces, no root `package.json`, no `apps/` or `packages/`. Decided by the user on 2026-12-31.
- Start as a modular monolith.
- Keep 3D city renderer isolated behind an interface; choose implementation after a small feasibility spike.
- Claude is primary; Codex collaborates through bounded tasks and this file.

## Current blockers

User decisions needed before M1 step 2:

1. Identity: Firebase Authentication (recommended in `docs/ARCHITECTURE.md`) or something else.
2. Development database: MongoDB Atlas (recommended) or a local single-node replica set in Docker.

## Next Codex assignment: local-date module

Pure functions, no new dependencies (use `Intl`), no edits outside the two owned files.

- `isValidTimezone(value)`: true only for IANA names `Intl` accepts. Reject non-strings, empty strings and offsets such as `+05:30`, which `Intl` also accepts.
- `isValidLocalDate(value)`: strict `YYYY-MM-DD` and a real calendar date (`2027-02-29` is false, `2028-02-29` is true).
- `toLocalDate(instant, timezone)`: `Date` to `YYYY-MM-DD` in that zone.
- `addDays(localDate, days)`: calendar arithmetic, unaffected by daylight saving.
- `isoWeekday(localDate)`: 1 (Monday) to 7 (Sunday).
- Invalid input to the last three throws `RangeError`.

Tests must cover: the same instant on different days in `Asia/Kolkata` and `America/Los_Angeles`, both daylight-saving changes, month, year and leap-day boundaries, and identical results when the process runs under a different `TZ`. Done when `npm run check` passes in `server/` and a handoff entry is added.

## Handoff log

Append new entries below. Do not delete or rewrite prior entries.

<!-- HANDOFF_ENTRIES_START -->

## YYYY-MM-DD HH:MM — AGENT — STATUS
- Task: Initial repository setup / replace this template with the first actual handoff.
- Files: `CLAUDE.md`, `AGENTS.md`, `message.md`
- Decisions: Follow the locked stack and collaboration rules above.
- Checks: Not applicable yet.
- Blockers: Repository structure and existing codebase not yet inspected.
- Next action: Claude should inspect the repository and propose a milestone-0 plan before scaffolding.

## 2026-12-31 15:57 — CLAUDE — DONE
- Task: Kickoff audit, docs and M0 foundation. Audit found only the agent files; no existing code.
- Files: `docs/*.md`, `package.json`, `package-lock.json`, `eslint.config.js`, `.gitignore`, `.gitattributes`, `.claude/launch.json`, `apps/api/**`, `apps/web/**`, `packages/shared-contracts/**`, `README.md`; stack lines in `CLAUDE.md`, `AGENTS.md`, `CLAUDE_CODE_PROMPT.md`.
- Decisions: Android is Flutter, by user instruction. npm workspaces for the JavaScript parts. `apps/mobile` is created in M2. No scores or rewards in M1.
- Checks: `npm run check` passed (lint, 12 API tests, 3 web tests, web build). API and web app run together; health, not-ready, 404 and bad-JSON responses confirmed by hand.
- Blockers: No MongoDB on this machine, so a real database connection is untested (retry logic is tested with a fake client). The two decisions above.
- Next action: User reviews and commits M0 and answers the two decisions; Codex takes the local-date module.

## 2026-12-31 16:13 — CLAUDE — DONE
- Task: Reorganised into `server/`, `client/` and `app/` by user instruction, with env handling and hosting steps for each. Replaces the `apps/` + `packages/` layout in the entry above.
- Files: `server/**`, `client/**`, `app/**`, `.claude/launch.json`, `README.md`, `CLAUDE.md` section 4, `CLAUDE_CODE_PROMPT.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`.
- Decisions: No shared code between folders; the HTTP API is the contract. Server adds `CORS_ORIGINS` (required in production). Client needs `VITE_API_URL` to build. Android application ID is `com.lifeverse.app`, changeable until the first store release.
- Checks: From a clean export of commit 4739bad: server lint and 18 tests; client lint, 3 tests and build. App analyze and 4 tests passed in the working tree. Server also started from a production-only install, and the client reached it across origins in a browser.
- Blockers: Real MongoDB connection untested. Android APK build not confirmed yet.
- Next action: Codex: build the local-date module on this branch. Your paths are now `server/src/shared/local-date.js` and `server/test/local-date.test.js`; `apps/api/` no longer exists.

<!-- HANDOFF_ENTRIES_END -->
