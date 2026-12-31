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

## Later outlines

| Collection | Milestone | Key constraint |
|---|---|---|
| focussessions | M3 | server derives credited duration; one active session per user |
| rewardtransactions | M3 | append-only; unique `{ userId, idempotencyKey }` |
| tasks: `parentTaskId`, `rootTaskId` | M4 | bounded depth, no cycles |
| goals, goaladjustments | M4 | every adjustment stores old value, new value, reason and bound |
| citystates | M5 | derived from ledger and progress, rebuildable |
| aiactions, aiapprovals | M6 | append-only audit |
| usagesummaries | M7 | daily totals only, no screen content |
| exercisesessions | M8 | counts and confidence only, no frames or landmarks |

### Reward ledger rules (M3)

- An entry holds `currency` (`coin` or `xp`), a signed integer `amount`, `reason`, `sourceType`, `sourceId` and `idempotencyKey`.
- Entries are never edited. Corrections are new, opposite entries.
- The balance is the sum of the ledger. Any cached balance is updated in the same transaction and can be rebuilt.
- Spending must check the balance and insert atomically. This needs a multi-document transaction, which **requires a MongoDB replica set**. A standalone local `mongod` will not work from M3 on; Atlas or a single-node replica set will.
