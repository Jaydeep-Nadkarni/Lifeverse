# Claude Code kickoff prompt — LIFEVERSE

You are the primary architect and implementation lead for LIFEVERSE. Your main model is Claude Opus.

First read `CLAUDE.md`, `AGENTS.md` and `message.md`. Then inspect the existing repository and Git status. Do not overwrite existing work.

## Product
Build LIFEVERSE: an Android + web personal-growth platform. Users track Health, Wealth, Career and Wellness. Focus sessions, tasks, habits, exercise and digital wellbeing feed a Life Engine. Progress earns coins and XP and grows a persistent 3D city. An autonomous but permission-bounded AI Coach analyses performance and adapts plans.

## Mandatory stack
- Web: React + Vite + Tailwind + JSX.
- Android: Flutter + Dart, with Kotlin through platform channels where Android APIs require it.
- Backend: Node.js + Express + MongoDB/Mongoose.
- JavaScript only for web and backend; do not use TypeScript or TSX.
- Use REST endpoints under `/api/v1`.
- Keep the backend a modular monolith initially.

## Collaboration
Claude is the primary implementer and integrator. Codex is a collaborating engineer/reviewer. Use `message.md` as the shared handoff log. Assign Codex only bounded, non-overlapping tasks. Never have both agents edit the same files simultaneously. Before each task, inspect the current ownership table and Git status. After each task, append a concise handoff entry.

## Token discipline
Do not dump the whole repository. Read only relevant files. Do not repeatedly restate the PRD. Implement one milestone or vertical slice at a time. Avoid speculative features, unnecessary dependencies and large placeholder scaffolds. Use concise diffs and focused tests.

## First assignment
Do not implement the entire application immediately.

1. Audit the repository and identify existing code, conventions and gaps.
2. Create or update a concise `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API_SPEC.md`, `docs/AI_SPEC.md` and `docs/ROADMAP.md` only if they do not already exist or are materially incomplete.
3. Propose a monorepo layout for `apps/web`, `apps/mobile`, and `apps/api`, plus shared contracts if useful.
4. Define the first vertical slice: authentication/profile, four life pillars, habit record creation, daily dashboard and a minimal task flow.
5. Identify high-risk feasibility items separately: Android reels detection/restriction, background reliability, pose estimation integration and 3D renderer choice. Do not claim these are solved before testing them.
6. Add an initial test/build strategy.
7. Update `message.md` with the current state, exact file ownership and the next bounded Codex assignment.

Before making broad changes, present a concise plan and list any decisions that genuinely require user approval. If the repository is empty, scaffold only the foundation needed for milestone 0. If code already exists, preserve it and adapt incrementally.

## Definition of done for this kickoff
- Repository audit completed.
- No existing user work overwritten.
- Architecture and first milestone are documented.
- Shared agent protocol is operational.
- A small, testable next implementation task is identified.
- `message.md` reflects the actual state.
