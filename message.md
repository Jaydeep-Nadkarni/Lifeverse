# LIFEVERSE — Shared Agent Message & Handoff Log

> Shared coordination file for Claude Code (primary) and Codex (collaborator).
> Keep this file concise. Do not use it as a transcript or duplicate the PRD.

## Project state

- **Product:** LIFEVERSE
- **Platforms:** Android app + responsive web app
- **Web:** React, Vite, Tailwind, JSX
- **Android:** React Native, JSX; Kotlin native modules where required
- **Backend:** Node.js, Express, MongoDB/Mongoose
- **Primary AI/implementation lead:** Claude Opus
- **Collaborator:** Codex
- **Current milestone:** Not started
- **Current branch:** Fill in after repository initialization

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
| Claude | Primary architecture and integration | Whole project; claim exact files before edits | READY |
| Codex | Independent review / bounded tasks assigned by Claude | No active file ownership | READY |

Before editing, agents must update this table with a narrow task and owned paths. Do not assign overlapping paths.

## Decisions log

- Use JavaScript and JSX for web, mobile and backend.
- Use React + Vite + Tailwind for web.
- Use React Native for Android; Kotlin is allowed for native Android capabilities.
- Use Express + MongoDB/Mongoose for backend.
- Start as a modular monolith.
- Keep 3D city renderer isolated behind an interface; choose implementation after a small feasibility spike.
- Claude is primary; Codex collaborates through bounded tasks and this file.

## Current blockers

- None recorded.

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

<!-- HANDOFF_ENTRIES_END -->
