# AGENTS.md — Shared Instructions for Codex and All Coding Agents

## Project
LIFEVERSE is an Android + web personal-growth platform with an Express/MongoDB backend, an AI Coach and a persistent 3D city.

## Locked stack
- Web: React + Vite + Tailwind + JavaScript/JSX.
- Android: React Native + JavaScript/JSX; Kotlin only for Android-native integrations.
- Backend: Node.js + Express + MongoDB/Mongoose.
- API: REST `/api/v1`.
- No TypeScript/TSX.
- Do not change the stack without documenting the reason and obtaining user approval.

## Read order
1. `AGENTS.md`
2. `message.md`
3. Relevant docs and source files only.
4. `CLAUDE.md` for product and engineering context when useful.

## Agent roles
- Claude Opus is the primary architect, implementation lead and integrator.
- Codex is a collaborating engineer and independent reviewer.
- The user is the final decision-maker.
- Do not assume another agent's work is merged until verified in the working tree.

## Coordination protocol
`message.md` is the shared handoff log. Before starting:
1. Read its current state.
2. Check Git status and relevant files.
3. Check for an active owner on the files you need.
4. Claim a bounded task in `message.md` before editing.

Never edit the same file concurrently with another agent. Prefer separate files/modules or review-only tasks. If ownership is unclear, do not edit; report the conflict.

After finishing, append a concise entry with:
- Date/time and agent
- Status
- Task
- Files changed
- Decisions
- Tests/checks
- Blockers
- Next action

Do not rewrite or erase another agent's entries. Keep the log concise; archive old completed entries only with user approval.

## Codex preferred task types
- Independent code review.
- Security and correctness review.
- Tests for a clearly bounded module.
- Reproduction and diagnosis of a bug.
- Review of API contracts and schema consistency.
- Isolated implementation in files not owned by Claude.
- Check platform/API feasibility and report sources when current facts matter.

Claude owns integration and final architectural consistency unless the user explicitly assigns otherwise.

## Engineering rules
- Inspect before editing.
- Make the smallest complete change.
- Preserve existing user work.
- Do not perform broad rewrites without approval.
- Use existing conventions and dependencies.
- Validate all external input.
- Enforce user-level data ownership on every API.
- Keep business rules deterministic and testable.
- Never allow an LLM direct arbitrary database or shell access.
- Use an auditable ledger for coins and XP.
- Make event handlers idempotent.
- Treat missing data as unknown, not failure.
- Do not claim tests passed unless run.
- Do not leave fake controls or unimplemented actions presented as complete.

## Token efficiency
- Read only files needed for the assigned task.
- Do not dump full files or large directory trees.
- Use concise summaries and targeted diffs.
- Avoid repeating product context.
- Do not duplicate docs.
- Report only relevant findings and exact paths.
- Ask Claude/user only when a real decision or blocker exists.

## Output format
At task completion, report:
1. Summary
2. Files changed
3. Checks run and results
4. Risks/blockers
5. Suggested next task

Append the matching handoff entry to `message.md`.
