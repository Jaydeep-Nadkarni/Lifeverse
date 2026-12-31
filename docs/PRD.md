# LIFEVERSE — Product Requirements

Status: draft for approval. Engineering rules live in `CLAUDE.md`; this file covers what we build and why.

## Product

LIFEVERSE is a personal life operating system for Android and web. Real-world actions improve four life pillars, earn coins and XP, and grow a persistent 3D city.

| Pillar | Covers | City district |
|---|---|---|
| Health | Exercise, sleep, nutrition habits | Health |
| Wealth | Saving, budgeting and money habits (tracking only, no financial advice) | Wealth |
| Career | Focused work, learning, projects | Career |
| Wellness | Rest, mindfulness, relationships, screen balance | Wellness |

## Principles

1. Encourage sustainable consistency. No shame, streak panic or rewards for overwork.
2. Missing data is **unknown**, never a failure.
3. Wellness and safety features never cost coins.
4. Estimates are labelled as estimates.
5. The user can see why any score, reward or AI action happened.

## Modules

| Module | User outcome | Milestone |
|---|---|---|
| Account and profile | Sign in, set name and timezone | M1 |
| Habits | Define habits per pillar and record a day | M1 |
| Tasks | Create, schedule and complete tasks (nested subtasks in M4) | M1, M4 |
| Daily dashboard | See today across four pillars | M1 |
| Focus | Timed sessions that survive app restarts | M3 |
| Rewards | Auditable coins, XP, achievements | M3 |
| Goals | Bounded 1% adjustments | M4 |
| City | Four districts grown by progress | M5 |
| AI Coach | Explanations, plans, approved actions | M6 |
| Digital wellbeing | Usage insight, optional limits | M7 |
| Fitness | On-device rep counting | M8 |

## First vertical slice (M1)

Platforms: API and web. Android gets the same slice in M2.

User stories and acceptance criteria:

1. **Sign in and profile.** A new user signs in, gets a profile, and can change display name and IANA timezone. An invalid timezone is rejected. No request can read another user's data.
2. **Pillars.** All four pillars are always visible, including when empty.
3. **Habits.** A user creates a habit in one pillar with a weekly schedule and a target. They can edit or archive it. Archiving keeps history.
4. **Habit record.** A user records a day as `completed`, `partial` or `skipped`. Repeating the same request changes nothing. They can correct or clear a record. A future day is rejected.
5. **Dashboard.** For a given local day the user sees each pillar's scheduled habits, their recorded state (or "not recorded"), and tasks due. "Today" follows the profile timezone.
6. **Tasks.** A user creates a task with optional pillar and due date, edits it, completes it, reopens it and deletes it.

Every screen handles loading, empty and error states.

Out of scope for M1: coins, XP, scores, streaks, reminders, subtasks, offline sync, AI, city.

## Non-goals

- Diagnosing or treating any condition, or claiming to cure addiction.
- Moving money, connecting bank accounts or giving investment advice.
- Uploading camera frames.
- iOS, until the Android and web products are stable.
