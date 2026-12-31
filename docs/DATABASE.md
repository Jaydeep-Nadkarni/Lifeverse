# LIFEVERSE — Database

MongoDB with Mongoose. All collections have `createdAt` and `updatedAt` in UTC. `userId` always means our `User._id`, never Google's ID.

The M1 collections below exist; later ones are outlines and get a full design in their own milestone.

## M1 collections

### users

| Field | Type | Rules |
|---|---|---|
| googleSub | String | required, unique; Google's stable account ID |
| displayName | String | 1–80 characters |
| timezone | String | valid IANA name, default `UTC` until the client sends one |

Email is not stored until a feature needs it.

### sessions

| Field | Type | Rules |
|---|---|---|
| userId | ObjectId | required, indexed |
| tokenHash | String | required, unique; SHA-256 of the session token |
| expiresAt | Date | required; MongoDB deletes the document after this time |

### habits

| Field | Type | Rules |
|---|---|---|
| userId | ObjectId | required |
| pillar | String | `health`, `wealth`, `career`, `wellness` |
| title | String | 1–120 characters |
| schedule.daysOfWeek | [Number] | ISO 1 (Mon) to 7 (Sun), at least one, no repeats |
| target.value | Number | greater than 0, default 1 |
| target.unit | String | up to 20 characters, default `times` |
| startDate | String | `localDate`; the habit is not scheduled before it |
| archivedAt | Date | null while active |

Index: `{ userId: 1, archivedAt: 1 }`

### habitrecords

| Field | Type | Rules |
|---|---|---|
| userId | ObjectId | required |
| habitId | ObjectId | required, must belong to `userId` |
| localDate | String | `YYYY-MM-DD` in the user's timezone |
| status | String | `completed`, `partial`, `skipped` |
| value | Number | optional, 0 or more |
| source | String | `manual` in M1 |

Indexes:
- `{ userId: 1, habitId: 1, localDate: 1 }` **unique**: one record per habit per day
- `{ userId: 1, localDate: 1 }`: dashboard

No row means "not recorded". Nothing writes a "missed" row.

### tasks

| Field | Type | Rules |
|---|---|---|
| userId | ObjectId | required |
| clientId | String | optional UUID for safe retries |
| title | String | 1–200 characters |
| notes | String | up to 5,000 characters |
| pillar | String | optional |
| status | String | `open`, `completed` |
| dueDate | String | optional `localDate` |
| completedAt | Date | set by the server |
| completedOn | String | the user's `localDate` at completion |

Indexes:
- `{ userId: 1, status: 1, _id: -1 }`: task list
- `{ userId: 1, status: 1, dueDate: 1 }`: due and overdue
- `{ userId: 1, completedOn: 1 }`: completed that day
- `{ userId: 1, clientId: 1 }` **unique**, partial where `clientId` exists

## Focus and rewards

### focussessions

`pillar`, `plannedMinutes`, `startedAt`, `endsAt`, `status` (active, completed, ended), then on finishing `finishedAt`, `localDate`, `minutes`, `coins`, `xp`. Times come only from the server's clock.

- Unique partial `{ userId: 1 }` where `status` is `active`: one running session per user
- `{ userId: 1, localDate: 1 }` and `{ userId: 1, finishedAt: -1 }`

### rewardentries (the ledger)

`sequence`, signed whole numbers `coins` and `xp`, `sourceType` (focus, habit, task), `sourceId`, `title`.

- Unique `{ userId: 1, sequence: -1 }`; `{ userId: 1, sourceType: 1, sourceId: 1 }`
- Entries are never edited or deleted. A correction is a new entry with the opposite amounts.
- Services state what a source should be worth in total, and only the difference is added. Repeating a request therefore earns nothing extra, and undoing one takes the reward back.

### wallets

One per user: `coins`, `xp`, `sequence`. Running totals of the ledger, updated in the same transaction and rebuildable from it. Every rewarded change writes the wallet first, so one user's simultaneous changes wait for each other.

Transactions **require a MongoDB replica set**. Atlas is one. A standalone local `mongod` is not, and saving a habit record there fails.

### Reward amounts

Set in `server/src/modules/rewards/rules.js`.

| Action | Coins | XP |
|---|---|---|
| Every 5 minutes of focus, up to 240 minutes a day | 1 | 2 |
| Habit done | 2 | 10 |
| Habit partly done | 1 | 5 |
| Task completed | 1 | 5 |

Level 2 starts at 100 XP, level 3 at 300, level 4 at 600: each level is 100 XP longer than the one before.

## Later outlines

| Collection | Milestone | Key constraint |
|---|---|---|
| tasks: `parentTaskId`, `rootTaskId` | M4 | bounded depth, no cycles |
| goals, goaladjustments | M4 | every adjustment stores old value, new value, reason and bound |
| citystates | M5 | derived from ledger and progress, rebuildable |
| aiactions, aiapprovals | M6 | append-only audit |
| usagesummaries | M7 | daily totals only, no screen content |
| exercisesessions | M8 | counts and confidence only, no frames or landmarks |

