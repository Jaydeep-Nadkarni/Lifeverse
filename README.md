# LIFEVERSE Agent Starter Pack

This pack contains the shared instructions and kickoff prompt for a Claude Code + Codex workflow.

## Files

- `CLAUDE.md` — primary instructions for Claude Code / Claude Opus.
- `AGENTS.md` — repository-wide rules, especially for Codex.
- `message.md` — shared coordination state and handoff log.
- `CLAUDE_CODE_PROMPT.md` — paste this into Claude Code to begin.

## Setup

1. Copy these files into the root of your LIFEVERSE repository.
2. Open the repository in your terminal/editor.
3. Start Claude Code from the repository root.
4. Paste the contents of `CLAUDE_CODE_PROMPT.md`, or ask Claude Code to read and follow it.
5. Have Claude inspect the repository and create the first milestone plan.
6. When assigning work to Codex, give it a bounded task and exact paths. Codex must read `AGENTS.md` and `message.md` first.
7. Both agents append concise updates to `message.md`.

## Collaboration reality check

The files provide a shared protocol; they do not create a live connection between separate Claude and Codex sessions. Both agents need access to the same working repository/filesystem (or a shared Git branch/worktree workflow). Do not run two agents editing the same working tree and overlapping files at the same time.

Recommended workflow:
- Claude owns architecture and integration.
- Codex handles isolated reviews, tests, bug investigations or separately owned modules.
- Use separate Git worktrees/branches for parallel implementation.
- Merge/review changes before Claude integrates them.
- Treat `message.md` as a concise handoff log, not a real-time lock manager.

## Stack locked in these files

- Web: React + Vite + Tailwind + JSX.
- Android: React Native + JSX, Kotlin native modules where necessary.
- Backend: Express + MongoDB/Mongoose.
- JavaScript/JSX, no TypeScript/TSX.
