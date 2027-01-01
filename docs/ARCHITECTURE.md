# LIFEVERSE — Architecture

## Repository layout

Three self-contained folders. Each has its own dependencies, lockfile, env file and deployment, and none imports code from another. One thing crosses over: building the app also builds the website, which it shows.

```text
server/   Express modular monolith
client/   React + Vite + Tailwind
app/      Flutter (Dart) + Kotlin
docs/
```

The HTTP API in `API_SPEC.md` is the only contract between them. Where the client or app needs a fixed value such as a pillar ID, it defines its own copy.

## The website inside the app (Android)

The app shows the website's own screens, so both always look the same and every feature, including the 3D scenes and the camera, is built once. Its files are packed into the app, so it opens without a connection. What only a phone can do stays native.

```text
client/src/phone/bridge.js  <->  WebPage.kt  <->  app/lib/web/web_bridge.dart  <->  session, offline, alert, reminders, Reels
```

- `WebPage.kt` serves the files under `https://appassets.androidplatform.net`, which Android reserves for this. Only this address can open there and only it can talk to the app. Links go to the user's browser.
- The page asks by name (`request`, `signIn`, `alert`, `reminders`, `reels`, `wake` and a few more) and Dart decides. The session token never reaches the page.
- The app tells the page about the session, the connection, the edges of the screen and the back button. In a browser `window.lifeverseApp` does not exist, and the website works as usual.
- Gradle runs `npm run build:app` in `client/` before each build, if something changed there.
- The screens update themselves. `npm run build` also puts them in `dist/app` of the hosted website, with `update.json`: a version, when the code was last changed, and a SHA-256 for each file. `app/lib/screens/screens.dart` looks there at each start and when the user comes back after half an hour. It downloads only changed files, checks them, and shows them at the next start or when the user asks.
- A new version is on trial for its first session. If it does not start twice, or any page breaks, the app returns to the version before and does not take that one again. An older version is never taken, so undo a change with a new commit and not by deploying an old one.
- Whoever can change the hosted website can change these screens. They can only ask for what the bridge offers, and never see the token.
- When screens need something new from the phone, raise `NEEDS` in `client/scripts/list-files.js` and `phoneVersion` in `screens.dart` together. Older apps then keep their screens and ask for the new app.
- An installed app can be older than the server. A kind of goal it does not know gets a hint to update, and `ErrorBoundary.jsx` keeps an error to one page.
- It needs Android System WebView 111 or newer (2023), which the Play Store keeps up to date. An older one gets a message.

## Configuration

| Folder | Variables | When read |
|---|---|---|
| `server/` | `NODE_ENV`, `PORT`, `LOG_LEVEL`, `MONGODB_URI`, `CORS_ORIGINS`, `GOOGLE_CLIENT_ID`, `GROQ_API_KEY`, `GROQ_MODEL`, `OPENROUTER_API_KEY`, `TRUST_PROXY_HOPS` | At start; validated in `src/config.js` |
| `client/` | `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID` | At build; the build fails without the first |
| `app/` | `API_URL`, `WEB_URL`, `GOOGLE_CLIENT_ID` | At build, through `--dart-define-from-file=.env` |

Client and app values are public. Secrets exist only in the server's environment. Hosting steps are in `README.md`.

## Backend

```text
server/src/
  server.js        process entry: config, database, listen, shutdown
  app.js           builds the Express app from injected dependencies
  config.js        environment validation
  database.js      MongoDB connection lifecycle
  http/            errors and cross-cutting middleware
  modules/<domain>/
    routes.js      paths and middleware
    controller.js  HTTP in/out only
    service.js     business rules
    model.js       Mongoose schema and indexes
    validators.js  zod schemas
```

A module only gets the files it needs. Domains: auth, users, life, habits, focus, tasks, fitness, wellbeing, goals, rewards, city, ai, notifications. Folders are created with their first real feature.

Rules:

- A module calls another module's service, never its model.
- `createApp` receives its dependencies, so HTTP tests run without a network or database.
- Every service function that touches user data takes `userId` as its first argument, and every query filters on it. Another user's record returns 404, not 403, so IDs cannot be probed.
- `life` (dashboard, scores) reads from other modules and writes nothing to them.

### Rewards and side effects

Services that earn coins or XP call `withRewards` in the rewards module, which saves the change and its ledger entry in one transaction. There is no event bus: a lost event would lose a reward. Redis/BullMQ is added only when a scheduled or retried job needs it. Nothing does so far: the website shows reminders itself while it is open, and the phone sets its own alarms.

## Identity

People sign in with Google. There are no LIFEVERSE passwords.

1. The client gets an ID token from Google and sends it to `POST /auth/google`.
2. The server checks its signature, audience, issuer and expiry with Google's library, then finds or creates the user by Google's `sub`. Email is never used as a key and is not stored.
3. The server returns its own random session token, valid for 30 days. Only a SHA-256 hash is stored, and signing out deletes it.
4. Later requests send `Authorization: Bearer <session token>`.

We issue our own sessions because Google's ID token lasts about an hour and we cannot revoke it. The Android app uses the same endpoint and requests its token for the same Web client ID.

The client keeps the token in `localStorage`, because a cookie would be blocked by some browsers when client and server are on unrelated domains. The cost is that injected script could read it, so the client must never render user content as HTML. If both end up under one domain, revisit an `HttpOnly` cookie.

The Android app keeps its token encrypted with a key in the Android Keystore, and is excluded from cloud backups.

The Google verifier is injected into `createApp`. Tests use a fake one; there is no bypass flag in production code.

## Time

- Instants are stored in UTC.
- A "day" is a `localDate` string (`YYYY-MM-DD`) computed in the user's IANA timezone and stored when the record is written. Changing timezone later never moves old records.
- Scheduling logic works on `localDate`, never on 24-hour arithmetic, because of daylight-saving changes.

## Offline and sync (Android)

The server is the source of truth. `app/lib/offline/` sits between the screens and the API:

- `OfflineCache` keeps the last answers for the dashboard (7 days), habits and tasks, and shows them with the phone's own changes added. A new day that was never loaded is worked out from the saved habits and open tasks.
- `OfflineSync` saves a change on the phone before sending it, then sends changes one at a time, oldest first. If the server takes longer than four seconds, for example because a free host put it to sleep, the saved data is shown and read again once it answers. It tries again on the next request, when the app returns to the front, and every 30 seconds while the app is open. Nothing is sent while the app is closed.
- `OfflineStore` keeps all of this in one private file, for one user. Signing out deletes it, after a warning if changes are waiting. An expired session keeps it for the next sign-in, and another user's sign-in drops it.

Only changes that are safe to send twice may wait: goal records (`PUT`/`DELETE` for a day, of every kind, also gym and wake-up) and tasks with their steps (`clientId` on creation). Everything else needs a connection, such as editing goals, the timer, GitHub proof, the home workout, mood, weight, buying Reels, the Coach and the city.

- The last write the server receives wins.
- A refused change is dropped and the user is told. It never blocks the ones behind it. Outages and server errors are retried.
- A task completed offline gets its completion time when it reaches the server.
- Offline, "today" follows the phone's clock and timezone, not the profile's.

## Focus alert (Android)

`FocusAlert.kt` sets one Android alarm for the end of the running session, so it comes with the screen off or the app closed. The switch in Profile is off until the user turns it on.

- The app passes on what `GET /focus` says each time the Timer page loads. A session started or stopped on the web is therefore unknown to the phone until then.
- The end time is saved on the phone, and the alarm is set again after a restart, an app update, or when exact alarms are allowed.
- Whoever notices the end first, the alarm or the open app, alerts. It never alerts twice for one session.
- Stopping the session or signing out cancels it.

## Reminders (Android)

`Reminders.kt` gives notifications also while the app is closed: tasks with a time, the plan of the day, getting up, the evening, and the weekly report on Sunday. All are off until the user switches them on, on Today or in Profile.

- Nothing comes from a server. When the app is used, Dart passes on the tasks of the next 7 days (`GET /tasks/reminders?days=7`) and what today's page says about the wake-up goal. The phone keeps that and sets one alarm for the next moment. `ReminderPlan.kt` decides the moments and has no Android in it, so it is unit-tested.
- A task added on the web is therefore unknown to the phone until the app is opened.
- The alarm is set again after a restart, an update, or a change of the clock or timezone. What was missed is shown if it is less than 2 hours old.
- Without "Alarms and reminders" Android may deliver them some minutes late.
- Nothing is shown while the app is in front, since the page does it itself. Signing out removes everything.
- A tap opens the right page through `OpenApp.kt`.

## Wake-up time (Android)

With "Usage access", which only the user can give, `WakeTime.kt` looks for the longest pause in using the phone that began before 7 in the morning and lasted 3 hours or more. Its end is offered as the time of getting up. It reads when something was opened, not what. Nothing is saved until the user confirms the time.

## Reels and Shorts (Android)

`ReelsService.kt` is an accessibility service that Android wakes only for Instagram and YouTube. It looks for the named parts of the Reels or Shorts player, counts the stops of its pager and the time it is visible, and shows the number watched today above the video. It presses "back" for the user when the next video would be more than the number they chose for the day.

- It starts only after a clear yes in the app and a switch in the phone's settings. It reads no text and does not know which videos are shown.
- `ReelsLimit.kt` holds the rules. A stricter number counts at once. Once today's number is reached, an easier one counts from tomorrow. Switching the whole feature off always works at once.
- More videos for one day cost coins (`/reels/purchases`). The server takes the coins, and the page tells the phone the sum. The Coach cannot buy any.
- The counter can be dragged, restyled or switched off, and closed for the day. Its planet gets sleepy towards the user's number. Counting and the limit go on without it. `CounterChoice.kt` keeps these choices on the phone.
- Only totals per day and app are kept, for 30 days, on the phone. They are never sent, and the Coach cannot see or change anything here. The server knows only how many were bought.
- The count is an estimate. An update of Instagram or YouTube can rename the parts, and then counting and closing stop until `ReelsApp` in `ReelsLog.kt` is corrected.

## Loading states

While data is on its way, a page shows its own shape: `client/src/skeletons/pages.jsx` has one per page and per part that loads by itself. They copy the layout of the real page, so change both together. A screen reader hears one sentence instead. `App.jsx` shows the same shape before the user is known, and `Scene3D` shows a flat outline until the scene is drawn.

## 3D scenes

Three.js draws the mountain (Today), the plant (sign-in and welcome pages), the four worlds (City), the focus city (Timer, City) and the building that rises during a session. `towers.js` makes the buildings for both. Each scene is one function in `client/src/scenes/` that takes plain data and gives back:

```text
{ update(data), dispose() }
```

- `Scene3D.jsx` is the only component that touches it. It loads Three.js only when needed and shows a plain fallback if WebGL is missing.
- Everything a scene shows is also on the page as text or buttons, so the page works without it. With "reduced motion" the scenes stand still.
- The app shows the same scenes. See spike S4 in `ROADMAP.md`.

## Counting exercise

`client/src/exercise/` counts push-ups and squats. MediaPipe finds the body in the camera picture inside the browser, and `reps.js` counts from the joint angles. Pictures are never stored or sent; the server receives only the number.

- The program is part of our own files. The 6 MB body model comes from Google's storage on first use.
- `@mediapipe/tasks-vision` is pinned to **0.10.21**. Later versions send usage figures to Google. Check that before updating.

## Security baseline

- Secrets come from environment variables. `.env` is ignored by git.
- Input is validated with zod before it reaches a service. Unknown fields are rejected.
- Browsers may call the API only from the origins in `CORS_ORIGINS`.
- Errors return a stable code and request ID, never a stack trace or driver message.
- `Authorization` and cookie headers are redacted from logs.
- Requests are limited per IP address: 300 a minute, and 30 sign-ins per 15 minutes. Counts live in each server process, so running several needs a shared store.
- Account export and deletion ship before any public release.

## Test and build strategy

| Level | Tool | Scope |
|---|---|---|
| Unit | Vitest | Services, date rules, scoring, ledger |
| HTTP | Vitest + Supertest | Validation, error shape, auth, ownership |
| Persistence | Vitest + real MongoDB | Unique indexes, idempotency, transactions (from M1) |
| Web components | Vitest + Testing Library | Loading, empty, error and success states |
| Flutter | `flutter analyze` and `flutter test` | Session, offline queue, updating the screens, and what the page may ask for |
| Kotlin | `gradlew :app:testDebugUnitTest` in `app/android/` | Counting Reels and the limit, the planet's mood, when reminders come, finding the end of the night |
| Native | Physical device, recorded results | Permissions, background behaviour, camera |

- Run `npm run check` in `server/` (lint, tests) and `client/` (lint, tests, build), and `flutter analyze` and `flutter test` in `app/`. All must pass before a handoff.
- Every user-owned endpoint needs a test proving a second user cannot access it.
- Unique-index behaviour must be tested on real MongoDB. A mock proves nothing about it.
- CI is not set up yet. When it is, it should run the same commands, one job per folder.
