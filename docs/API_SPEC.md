# LIFEVERSE — API

Base path `/api/v1`. JSON only. Request bodies are limited to 100 KB.

## Conventions

Success:

```json
{ "data": {} }
```

Error:

```json
{ "error": { "code": "VALIDATION_FAILED", "message": "…", "requestId": "…", "details": [] } }
```

`details` appears only for validation errors, as `{ "path", "message" }`. Every response carries `X-Request-Id`.

| Code | HTTP | Meaning |
|---|---|---|
| `INVALID_JSON` | 400 | Body could not be parsed |
| `VALIDATION_FAILED` | 400 | Input breaks a rule |
| `UNAUTHENTICATED` | 401 | Token missing, invalid or expired |
| `NOT_FOUND` | 404 | No such route, or no such record for this user |
| `CONFLICT` | 409 | State does not allow the change |
| `PAYLOAD_TOO_LARGE` | 413 | Body over the limit |
| `RATE_LIMITED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Unexpected failure |
| `SERVICE_UNAVAILABLE` | 503 | Database or Google is unavailable, or sign-in is not set up |

Dates called `localDate` or `dueDate` are `YYYY-MM-DD`. Instants are ISO 8601 UTC.

## Implemented

| Method | Path | Result |
|---|---|---|
| GET | `/health` | 200 while the process runs. Does not check dependencies. |
| GET | `/ready` | 200 `{ status: "ready", checks: { database: "up" } }`, or 503 `{ status: "not_ready", checks: { database: "down" } }`. Both inside `data`. |
| POST | `/auth/google` | Body `credential` (Google ID token) and optional `timezone`, used only for a new profile. Returns `{ token, expiresAt, user }`. |
| DELETE | `/auth/session` | Signs out the current session. 204. |
| GET | `/me` | The profile: name, timezone, motto, picture, date of birth, gender, height, colours, hidden cards, and `welcomed` |
| PATCH | `/me` | Any of `displayName` (1–80 characters), `timezone` (IANA name), `motto`, `avatar`, `accent`, `photo` (small JPEG as a data URL, or null), `birthDate`, `gender`, `heightCm`, `weightUnit`, `place` (`name`, `latitude`, `longitude`, or null), `hiddenCards`, and `welcomed: true` once the welcome pages are done. Returns the profile. |
| GET | `/me/stats` | Totals for the profile, with `bmi` (null without height and weight) |
| GET | `/me/export` | Everything stored about the user |
| DELETE | `/me` | Deletes the account and all its data for good |
| GET | `/habits` | Active goals. `?includeArchived=true` adds archived ones. |
| POST | `/habits` | `pillar`, `title`, `schedule`, optional `kind`, `exercise`, `target`, `grows`, `growthLimit`, `private`, `startDate` (default today). 409 above 100 active goals. |
| PATCH | `/habits/:habitId` | Any of those fields except `kind` and `exercise`, or `archived` |
| PUT | `/habits/:habitId/records/:localDate` | See "Goals" below. Replaces the day's record, so retries are safe. Future dates return 400. |
| DELETE | `/habits/:habitId/records/:localDate` | Returns the day to "not recorded". 204 even if absent. |
| POST | `/habits/:habitId/proofs` | `url` of a public GitHub file, folder or commit. Returns `{ accepted, problem, comment }`. 409 if the same code already counted. 503 if the check is unavailable; then nothing is counted. |
| DELETE | `/habits/:habitId/proofs/:proofId` | Takes a proof back. 204. |
| GET | `/tasks` | `?status=open\|completed&cursor=&limit=` (default 50, up to 100). Newest first, with `subtasks` inside. Returns `{ tasks, nextCursor }`. |
| GET | `/tasks/reminders` | `?days=` (1–7, default 1). Open tasks with a time still to come, soonest first: `{ id, title, dueDate, dueTime, inMs }` |
| POST | `/tasks/rate` | Lets the AI rate the difficulty of open tasks |
| POST | `/tasks` | `title`, optional `notes`, `pillar`, `dueDate`, `dueTime` (`HH:MM`), `parentId`, `clientId` (UUID). Repeating a `clientId` returns the first task with 200 instead of 201. |
| PATCH | `/tasks/:taskId` | Any of those except `clientId` and `parentId`, plus `status`. `null` clears `pillar`, `dueDate` or `dueTime`. |
| DELETE | `/tasks/:taskId` | Deletes it with its steps. 204, or 404 if absent. |
| GET | `/dashboard` | `?date=` defaults to today in the user's timezone. Also gives `focus` (`minutes` of that day and `totalMinutes`) and `journal` (null if none). |
| GET | `/progress` | `?days=7\|30`. Per area `score` (null below `minRecorded` records), `previousScore`, `counts` and its `goals` day by day. |
| GET | `/progress/year` | XP per day of the last year, for the heat map |
| GET | `/weight` | `?days=`. Weights. A day without one counts as the last known weight. |
| PUT, DELETE | `/weight/:localDate` | `kg` |
| POST | `/workouts/home` | Makes today's home workout. Returns the first one if there already is one. |
| PUT, DELETE | `/workouts/home/:localDate` | `done`: how much was done of each exercise |
| GET | `/workouts/gym` | `?skip=`. Gym history, newest first |
| GET | `/reels` | `?date=`. `{ localDate, bought, coins, packs, prices, mostAtOnce }`. `prices`: tenths of a coin for each video up to a number |
| POST | `/reels/purchases` | `clientId` (UUID), `localDate`, `reels` (any whole number from 1). Spends coins. |
| GET | `/invites` | `{ code, friends, coins, hasRedeemed, link }`. The user's own code, and how many friends used it |
| POST | `/invites/redeem` | `code`. Pays 100 coins, once for each account. 404 for an unknown code, 409 for the own one or a second time. |
| GET | `/weather` | `{ place, now: { kind, celsius, isDay } }` for the place in the profile. Both null without one; 503 if the weather service is down. |
| GET | `/weather/places` | `?name=`. Places to choose from |
| GET | `/reports` | Weekly reports, and whether this week's is due |
| POST | `/reports/questions` | Questions for this week, each with answers to choose from |
| POST | `/reports` | The answers. Returns the finished report. |
| GET | `/focus` | `{ active, minutesToday, buildings, rewardLimitMinutes, recent }`. `active` is a session or null, with `remainingMs`. Closes a session whose time has run out. |
| GET | `/focus/history` | `?days=`. Minutes and sessions per day. |
| GET | `/focus/stats` | All focused minutes: `today`, `last7Days`, `last30Days`, `total`, with `sessions`, `days` and minutes per `labels`. |
| GET | `/focus/city` | `totalMinutes`, one of `buildings` per session of at least a minute (oldest first, up to 1000), and `landmarks` with `built`. |
| POST | `/focus/sessions` | `plannedMinutes` (5–120), optional `label` (up to 40 characters) and `pillar`. 409 if one is already running. |
| POST | `/focus/sessions/:sessionId/finish` | Stops it and returns `minutes`, `coins` and `xp`. Repeating it changes nothing. |
| GET | `/journal` | `?days=` (default 30). Entries of the last days. Days without one are left out. |
| PUT | `/journal/:localDate` | `mood` (1–5), optional `note` (up to 1000 characters). Future dates return 400. |
| DELETE | `/journal/:localDate` | Removes it. 204 even if absent. |
| GET | `/rewards` | `{ coins, xp, level, levelStartsAt, nextLevelAt }` |
| GET | `/rewards/history` | `?cursor=&limit=` (default 30, up to 100). Newest first. Returns `{ entries, nextCursor }`. |
| GET | `/achievements` | All achievements with progress, and which are earned |
| GET | `/city` | Districts with level, buildings and decorations, and the shop |
| POST | `/city/decorations` | `clientId`, `district`, `type`. Spends coins. |
| GET | `/coach` | Settings, conversation, waiting suggestions, messages left today and a summary of the week |
| PATCH | `/coach/settings` | `enabled`, `autoGoals`, `autoTasks` |
| POST | `/coach/messages` | Sends one message. 60 a day. |
| POST | `/coach/memories` | Something the Coach should remember. `DELETE /coach/memories/:id` forgets it. |
| DELETE | `/coach/messages` | Clears the conversation. The log of actions stays. |
| POST | `/coach/proposals/:id/approve`, `…/reject` | Answers a suggestion, once |
| GET | `/coach/log` | Everything the Coach did or tried to do |
| POST | `/coach/log/:entryId/undo` | Takes one action back |

Everything except the health routes and `POST /auth/google` requires `Authorization: Bearer <token>`.

### Goals

The path says `habits`, people see "goals". The `kind` decides how a day is recorded with `PUT`:

| `kind` | Measured by | Body |
|---|---|---|
| `check` | Yes or no | `status`: `completed`, `partial` or `skipped` |
| `count` | A number per day | `value` |
| `amount` | Adding up to one total | `value` added that day |
| `camera` | Counted repetitions; `exercise` is `push_up` or `squat` | `value`, `source: "camera"` |
| `sessions` | Three check-ins: 00–08, 08–16, 16–24 | `sessions`, such as `[0, 2]`. A part cannot be confirmed before it starts, and cannot be skipped. |
| `gym` | At the gym or at home | `place`: `gym` or `home`. For the gym also `exercises`, each with `name`, `quantity`, `unit` (`reps`, `sets`, `kg`, `min`, `sec`, `km`) and optional `notes`. |
| `wake` | When the user got up, in minutes after midnight | `value`, from 180 on |
| `proof` | Accepted GitHub links | Only through `/proofs`. A plain `PUT` returns 409. |

- `schedule.daysOfWeek` lists ISO weekdays. `schedule.timesPerWeek` (1–6) means any of those days until done that often in the week.
- `grows: true` (kinds `check`, `count`, `camera` and `wake`) makes the target 1% bigger for each day on which it was met, up to `growthLimit` or three times the start. A wake-up time gets earlier instead.
- `private: true` keeps a goal away from the Coach.

### Dashboard response

```json
{
  "data": {
    "localDate": "2027-01-04",
    "today": "2027-01-04",
    "timezone": "Asia/Kolkata",
    "pillars": [
      {
        "pillar": "health",
        "habits": [
          { "id": "…", "title": "Push-ups", "kind": "camera", "exercise": "push_up", "target": { "value": 10, "unit": "push-ups" }, "grows": true, "scheduled": true, "record": null }
        ],
        "summary": { "scheduled": 1, "completed": 0, "partial": 0, "skipped": 0, "notRecorded": 1 }
      }
    ],
    "tasks": { "due": [], "overdue": [], "completed": 0 }
  }
}
```

All four pillars are always present. A goal appears if it was scheduled that day or has a record. Depending on its kind it also has `total`, `week`, `sessions` or `proofs`.
