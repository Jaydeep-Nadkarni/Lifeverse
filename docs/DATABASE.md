# LIFEVERSE — Database

MongoDB with Mongoose. All collections have `createdAt` and `updatedAt` in UTC. `userId` always means our `User._id`, never Google's ID.

The collections under "Later outlines" do not exist yet.

## People, goals and tasks

### users

| Field | Type | Rules |
|---|---|---|
| googleSub | String | required, unique; Google's stable account ID |
| displayName | String | 1–80 characters |
| timezone | String | valid IANA name, default `UTC` until the client sends one |
| motto, avatar, accent, photo, weightUnit, hiddenCards | | how the profile looks; `photo` is a small JPEG as a data URL |
| heightCm | Number | 50–260 or null |
| birthDate | String | `YYYY-MM-DD` or null |
| gender | String | `male`, `female`, `other`, `unsaid` or null |
| place | Object | `name`, `latitude`, `longitude` of the place for the weather, or null. `live` ones follow where the user is, rounded to about 10 km |
| inviteCode, invitedBy | String, ObjectId | the own code (unique), and whose code was redeemed; null before |
| welcomedAt | Date | when the welcome pages were finished; null shows them |

Email is not stored until a feature needs it.

### sessions

| Field | Type | Rules |
|---|---|---|
| userId | ObjectId | required, indexed |
| tokenHash | String | required, unique; SHA-256 of the session token |
| expiresAt | Date | required; MongoDB deletes the document after this time |

### habits

Shown to people as goals. What each kind means is in `API_SPEC.md`, the rules are in `server/src/modules/habits/rules.js`.

| Field | Type | Rules |
|---|---|---|
| userId | ObjectId | required |
| pillar | String | `health`, `wealth`, `career`, `wellness` |
| title | String | 1–120 characters |
| kind | String | `check` (default), `count`, `amount`, `camera`, `proof`, `sessions`, `gym`, `wake`; never changes |
| exercise | String | `push_up` or `squat` for the kind `camera`, else null |
| schedule.daysOfWeek | [Number] | ISO 1 (Mon) to 7 (Sun), at least one, no repeats |
| schedule.timesPerWeek | Number | 1–6 or null |
| target.value | Number | greater than 0, default 1 |
| target.unit | String | up to 20 characters, default `times` |
| grows, growthLimit, growthFrom | | 1% growth, its limit, and the day it counts from after the target was changed by hand |
| private | Boolean | never given to the Coach |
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
| target | Number | the target of that day, because it may grow later |
| sessions | [Number] | confirmed parts of the day, for the kind `sessions` |
| source | String | `manual`, `camera`, `proof`, `coach` |

Indexes:
- `{ userId: 1, habitId: 1, localDate: 1 }` **unique**: one record per habit per day
- `{ userId: 1, localDate: 1 }`: dashboard

No row means "not recorded". Nothing writes a "missed" row.

### goalproofs

Accepted GitHub links only: `habitId`, `localDate`, `url`, `contentHash`, `problem`, `comment`. The code itself is not stored.

- Unique `{ userId: 1, contentHash: 1 }`: the same solution cannot count twice
- `{ userId: 1, habitId: 1, localDate: 1 }`

### tasks

| Field | Type | Rules |
|---|---|---|
| userId | ObjectId | required |
| clientId | String | optional UUID for safe retries |
| title | String | 1–200 characters |
| notes | String | up to 5,000 characters |
| pillar | String | optional |
| status | String | `open`, `completed` |
| difficulty | String | `easy`, `medium`, `hard`, or null until the AI rated it |
| dueDate | String | optional `localDate` |
| dueTime | String | optional `HH:MM`, only with a due date |
| parentId, rootId | ObjectId | null on a top task |
| completedAt | Date | set by the server |
| completedOn | String | the user's `localDate` at completion |

Indexes:
- `{ userId: 1, status: 1, _id: -1 }`: task list
- `{ userId: 1, status: 1, dueDate: 1 }`: due and overdue
- `{ userId: 1, completedOn: 1 }`: completed that day
- `{ userId: 1, clientId: 1 }` **unique**, partial where `clientId` exists

## Focus and rewards

### focussessions

`plannedMinutes`, optional `label` (the user's own words) and `pillar` (the website does not send one), `startedAt`, `endsAt`, `status` (active, completed, ended), then on finishing `finishedAt`, `localDate`, `minutes`, `coins`, `xp`. Times come only from the server's clock.

- Unique partial `{ userId: 1 }` where `status` is `active`: one running session per user
- `{ userId: 1, localDate: 1 }` and `{ userId: 1, finishedAt: -1 }`

The focus city is not stored. It is worked out from the sessions: one building each, and landmarks at 1, 5, 10, 25, 50 and 100 hours in total (`server/src/modules/focus/city.js`).

### journalentries

`localDate`, `mood` (1 to 5), `note`. Private: no coins, no score, and never given to the Coach.

- Unique `{ userId: 1, localDate: 1 }`

### weights

`localDate`, `kg`. Unique `{ userId: 1, localDate: 1 }`.

### homeworkouts

One per user and day: the exercises with their goal, and how much was done. Gym visits are in `habitrecords`, which is what the gym history shows.

### reelspurchases

`clientId`, `localDate`, `reels`: more videos bought for one day. Unique `{ userId: 1, clientId: 1 }`.

### weeklyreports, reportquestions

One report per calendar week (`week` is its Monday): the answers, the numbers of that time, and the text. `reportquestions` holds only the latest questions of each user.

### rewardentries (the ledger)

`sequence`, signed whole numbers `coins` and `xp`, `sourceType` (focus, habit, task, achievement, city, reels, workout, invite), `sourceId`, `pillar` (null if none), `title`.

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
| Each minute of a timer that ran its full length, up to 240 minutes a day | 1, times the bonus | — |
| Every 5 minutes of focus, also when stopped early, up to 240 minutes a day | — | 2 |
| Daily goal reached | 2 | 10 |
| Daily goal partly reached | 1 | 5 |
| Task completed: easy or not rated, medium, hard (its steps earn nothing themselves) | 2, 4, 8 | 5, 10, 20 |
| A friend's invite code, once | 100 | — |

The bonus depends on the length: 1.2 above 25 minutes, 1.5 from 45, 2 from 60, 2.5 from 75, 3 from 90, 3.5 from 100 and 5 for 120. The user asked that no screen mentions it.

Level 2 starts at 100 XP, level 3 at 300, level 4 at 600: each level is 100 XP longer than the one before.

### earnedachievements

`code` and `earnedAt`. Unique `{ userId: 1, code: 1 }`.

## City

District levels and buildings are worked out from the XP of each pillar and never stored. `decorations` holds what was bought: `district`, `type`, `clientId`. Unique `{ userId: 1, clientId: 1 }`, so a repeated purchase costs nothing extra.

## Coach

| Collection | Holds |
|---|---|
| coachsettings | `enabled` (off until the user turns it on), `autoGoals`, `autoTasks` |
| coachmessages | the conversation; the user can clear it |
| coachmemories | what the user asked the Coach to remember |
| coachturns | messages and proofs used per day, kept apart so clearing the chat does not reset the limit |
| coachproposals | suggestions waiting for a yes, valid for 24 hours |
| coachlogs | append-only record of every tool request, also refused ones |

## Not stored here

How many Reels and Shorts were watched stays on the phone. So do the times of reminders and when the phone was used.

