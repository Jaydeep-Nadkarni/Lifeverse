# LIFEVERSE — Shared Agent Message & Handoff Log

> Shared coordination file for Claude Code (primary) and Codex (collaborator).
> Keep this file concise. Do not use it as a transcript or duplicate the PRD.

## Project state

- **Product:** LIFEVERSE
- **Platforms:** Android app + responsive web app
- **Web:** React, Vite, Tailwind, JSX
- **Android:** Flutter, Dart; Kotlin through platform channels where required. Its screens are the website's own, packed into the app
- **Backend:** Node.js, Express, MongoDB/Mongoose
- **Primary AI/implementation lead:** Claude Opus
- **Collaborator:** Codex
- **Current milestone:** M1 to M8 built on the web and in the Android app; see the open points in `docs/ROADMAP.md`
- **Branch:** `Jaydeep`, pushed to GitHub. All work goes there, in the one `Lifeverse/` folder.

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
| Claude | Everything | Whole project | ACTIVE |
| Codex | Paused by the user on 2026-12-31. Do not start work until the user says so. | None | PAUSED |

Before editing, agents must update this table with a narrow task and owned paths. Do not assign overlapping paths.

## Decisions log

- Use JavaScript and JSX for web and backend.
- Use React + Vite + Tailwind for web.
- Use Flutter (Dart) for Android; Kotlin is allowed for native Android capabilities. Decided by the user on 2026-12-31, replacing React Native before any mobile code existed.
- Use Express + MongoDB/Mongoose for backend.
- Use Google OAuth for sign-in, not Firebase. Decided by the user on 2026-12-31. The server issues its own 30-day sessions.
- Three self-contained folders: `server/`, `client/` (React web) and `app/` (Flutter). Each has its own dependencies and env. No npm workspaces, no root `package.json`, no `apps/` or `packages/`. Decided by the user on 2026-12-31.
- The Android app shows the website's screens, packed into the APK, in a WebView inside Flutter. Decided on 2027-01-01, after the user asked for exactly the website's look and skeletons. Gain: one set of screens, always the same. Cost: 3D and lists depend on the phone's WebView (version 111 or newer), and the Flutter screens were removed. Sign-in, offline use, the focus alert and Reels stay native.
- Start as a modular monolith.
- Keep 3D city renderer isolated behind an interface; choose implementation after a small feasibility spike.
- Claude is primary; Codex collaborates through bounded tasks and this file.

## Current blockers

- The website's address `https://lifeverse-web.onrender.com` must be added to the Google web client's JavaScript origins by the user.
- Google Play would need its own signing key, and a declaration and video for the accessibility service.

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

## 2026-12-31 15:57 — CLAUDE — DONE
- Task: Kickoff audit, docs and M0 foundation. Audit found only the agent files; no existing code.
- Files: `docs/*.md`, `package.json`, `package-lock.json`, `eslint.config.js`, `.gitignore`, `.gitattributes`, `.claude/launch.json`, `apps/api/**`, `apps/web/**`, `packages/shared-contracts/**`, `README.md`; stack lines in `CLAUDE.md`, `AGENTS.md`, `CLAUDE_CODE_PROMPT.md`.
- Decisions: Android is Flutter, by user instruction. npm workspaces for the JavaScript parts. `apps/mobile` is created in M2. No scores or rewards in M1.
- Checks: `npm run check` passed (lint, 12 API tests, 3 web tests, web build). API and web app run together; health, not-ready, 404 and bad-JSON responses confirmed by hand.
- Blockers: No MongoDB on this machine, so a real database connection is untested (retry logic is tested with a fake client). The two decisions above.
- Next action: User reviews and commits M0 and answers the two decisions; Codex takes the local-date module.

## 2026-12-31 16:13 — CLAUDE — DONE
- Task: Reorganised into `server/`, `client/` and `app/` by user instruction, with env handling and hosting steps for each. Replaces the `apps/` + `packages/` layout in the entry above.
- Files: `server/**`, `client/**`, `app/**`, `.claude/launch.json`, `README.md`, `CLAUDE.md` section 4, `CLAUDE_CODE_PROMPT.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`.
- Decisions: No shared code between folders; the HTTP API is the contract. Server adds `CORS_ORIGINS` (required in production). Client needs `VITE_API_URL` to build. Android application ID is `com.lifeverse.app`, changeable until the first store release.
- Checks: From a clean export of commit 4739bad: server lint and 18 tests; client lint, 3 tests and build. App analyze and 4 tests passed in the working tree. Server also started from a production-only install, and the client reached it across origins in a browser.
- Blockers: Real MongoDB connection untested. Android APK build not confirmed yet.
- Next action: Codex: build the local-date module on this branch. Your paths are now `server/src/shared/local-date.js` and `server/test/local-date.test.js`; `apps/api/` no longer exists.

## 2026-12-31 16:30 — CLAUDE — DONE
- Task: M1 step 2. Google sign-in, revocable sessions, profile API, and web sign-in and profile screens.
- Files: `server/src/{app,config,constants,database,server}.js`, `server/src/http/{validate,rate-limit}.js`, `server/src/modules/{auth,users}/**`, `server/test/**`, `server/vitest.config.js`, `client/src/**`, `client/test/App.test.jsx`, both `.env.example` files, docs. Removed the client status screen.
- Decisions: Users are keyed by Google `sub`; email is not stored. The database name defaults to `lifeverse` when the URI has none. `isTimezone` lives in `users/validators.js` until the local-date module lands; then replace it with `isValidTimezone`.
- Checks: server lint and 56 tests (real temporary MongoDB, Google's real verification code with a test key); client lint, 9 tests and build. Profile load, edit, reload and sign-out confirmed in a browser. The Atlas database connected. The earlier APK build also succeeded.
- Blockers: Real Google sign-in is untested; the OAuth client has no authorized JavaScript origins yet.
- Next action: Codex: local-date module, still on `server/src/shared/local-date.js` and its test.


## 2026-12-31 16:37 — CODEX — DONE
- Task: Implement pure local-date helpers for timezone validation, local date conversion, calendar-day arithmetic and ISO weekdays.
- Files: `server/src/shared/local-date.js`, `server/test/local-date.test.js`.
- Decisions: Kept date handling independent of process timezone; did not change the existing users validator because this task owns only the two listed files.
- Checks: `npx vitest run test/local-date.test.js` passed (6 tests). `npm run check` lint passed; full suite hit HTTP bind EACCES and Mongo hook timeout.
- Blockers: Full server suite requires local network access for HTTP/Mongo tests.
- Next action: Claude can wire `isValidTimezone` into `users/validators.js` when integrating.


## 2026-12-31 16:38 — CODEX — REVIEW DONE
- Task: Review sign-in, session handling, user ownership and request limits.
- Files: Review only; no source changes.
- Findings: Medium deployment risk: `server/src/http/rate-limit.js:5-6` uses a per-process in-memory store. With two load-balanced replicas, an IP can make up to 60 sign-in attempts per 15-minute window by sending 30 to each replica, bypassing the configured 30-attempt limit (`server/src/modules/auth/routes.js:12`).
- Checks: Read auth/user routes, services, models, Google verifier, client session flow and existing auth tests. No cross-user profile access or direct session validation bypass found in the reviewed paths.
- Blockers: None.
- Next action: Use a shared rate-limit store or enforce the sign-in limit at a shared edge before horizontal scaling.

## 2026-12-31 16:47 — CLAUDE — DONE
- Task: Rest of M1: habits, daily records, tasks, dashboard, and the Today, Habits and Tasks web screens. Integrated Codex's local-date module.
- Files: `server/src/modules/{habits,tasks,life}/**`, `server/src/shared/**`, `server/test/{habits,daily}.test.js`, `client/src/{today,habits,tasks,lib}/**`, client tests, docs.
- Decisions: Rate limits stay in memory while there is one server process; Codex's finding applies before running several. The client now uses React Router, so static hosts need an `index.html` fallback.
- Checks: server lint and 99 tests on a real temporary MongoDB; client lint, 24 tests and build. Full flow confirmed in a browser at desktop and phone size.
- Blockers: Real Google sign-in waits for the authorized JavaScript origins.
- Next action: M2 (Android) or M3 (focus sessions and rewards).

## 2026-12-31 16:54 — CLAUDE — DONE
- Task: M3 on server and web: focus sessions, coin and XP ledger, levels, Focus and Rewards screens. Habits and tasks now earn rewards.
- Files: `server/src/modules/{focus,rewards}/**`, habit and task services, `server/test/rewards.test.js`, `client/src/{focus,rewards}/**`, client tests, docs.
- Decisions: Reward amounts are Claude's proposal, in `rewards/rules.js`. Focus stops earning after 240 minutes a day. MongoDB must be a replica set (Atlas is).
- Checks: server lint and 123 tests; client lint, 30 tests and build; full flow in a browser with a temporary database.
- Blockers: Real Google sign-in is still unconfirmed. Pillar scores need the user's formula.
- Next action: M2 (Android).

## 2026-12-31 17:17 — CLAUDE — DONE
- Task: M2 Android app, online part: Google sign-in, Today, habits, tasks, focus, rewards, profile.
- Files: `app/lib/**`, `app/test/**`, `app/android` (timezone channel, backup off, Gradle setting), `app/.env.example`, docs.
- Decisions: `google_sign_in` and `flutter_secure_storage` added; no state-management package. `kotlin.incremental=false`, because Kotlin's cache fails when the project and pub cache are on different drives.
- Checks: `flutter analyze` clean, 21 tests, debug APK builds. Full flow on an Android 15 emulator against the real server code, with a stand-in for Google's popup only.
- Blockers: Real Google sign-in on Android is untested and needs the Android OAuth client. Not tried on a physical phone.
- Next action: Offline queue (rest of M2).

## 2026-12-31 17:48 — CLAUDE — DONE
- Task: Offline support in the Android app.
- Files: `app/lib/offline/**`, `app/lib/session/session.dart`, `app/lib/app.dart`, profile sign-out warning, `app/test/offline_test.dart`, docs.
- Decisions: Rules are in `docs/ARCHITECTURE.md`. `path_provider` added for the private file. No background sending while the app is closed.
- Checks: `flutter analyze` clean, 31 tests, debug APK builds. The real sync code and files also ran against the real server code with lost replies and a restart: nothing doubled, and the offline view matched the server afterwards.
- Blockers: Not yet run on Android itself: too little free memory for the emulator. Real Google sign-in on Android is untested.
- Next action: Run it on a phone.

## 2026-12-31 17:52 — CLAUDE — DONE
- Task: First run on a physical phone (Samsung A35, Android 17).
- Files: `docs/ROADMAP.md`.
- Decisions: The debug build used `API_URL=http://localhost:4000` with `adb reverse tcp:4000 tcp:4000`. Run that again after each reconnect of the cable.
- Checks: Real Google sign-in works. With the server link cut, the app restarted into the saved day and showed the offline bar, then recovered once the link was back.
- Blockers: No change has been made offline and sent from the phone yet.
- Next action: The user tries that with their own habit or task.

## 2026-12-31 17:59 — CLAUDE — REVIEW_REQUIRED
- Task: Alert on Android when a focus session ends.
- Files: `app/android/**/FocusAlert.kt`, `MainActivity.kt`, manifest, `app/lib/focus/{focus_alert,alert_switch,focus_screen}.dart`, `app/lib/app.dart`, tests, docs.
- Decisions: One alarm, no foreground service; user-granted exact alarms with a late fallback. Reasons are in `docs/ROADMAP.md` S2. No new dependency.
- Checks: `flutter analyze` clean, 38 tests, arm64 debug APK builds.
- Blockers: The alarm and notification have not run on a phone yet (phone unplugged, too little free memory for the emulator).
- Next action: Install it on the phone and run the S2 tests.

## 2026-12-31 18:14 — CLAUDE — REVIEW_REQUIRED
- Task: First test of the focus alert on the Samsung A35.
- Files: `app/lib/focus/focus_screen.dart`, `app/test/focus_alert_test.dart`, `docs/ROADMAP.md`.
- Decisions: When the open app sees the time run out, it alerts at once, without waiting for the server or a late alarm.
- Checks: From Android's own log: due 18:07:15, alerted with sound 18:11:00, tapped 18:11:04 and opened Focus. Exact alarms were not allowed. The session gave 5 minutes, 1 coin and 2 XP although the server link dropped meanwhile. `flutter analyze` clean, 39 tests.
- Blockers: Not tested: exact alarms, the app swiped away, a phone restart, a long session on battery.
- Next action: The user allows alarms and reminders, then a second 5-minute test.

## 2027-01-01 14:13 — CLAUDE — REVIEW_REQUIRED
- Task: Website rebuilt around daily goals, after the user's new direction: timer apart from the areas, own 3D look instead of Forest's, goals that are checked, and a Coach that acts by itself.
- Files: `server/src/modules/{habits,life,focus,ai,tasks,city,achievements,account,rewards}/**`, `client/src/**`, tests, all of `docs/`, `README.md`.
- Decisions: "Habits" became "goals" on screen only; API and database keep the name. `three`, `@mediapipe/tasks-vision` (pinned to 0.10.21, later versions report usage) and a heading font added. Coach uses Groq. Once turned on it may act by itself, up to 15 undoable changes a day; larger jumps, totals and deleting wait for a yes. The no-porn goal is private and never reaches the Coach.
- Checks: server lint and 200 tests; client lint, 56 tests and build. Every screen viewed in a browser on made-up data, the main ones also at phone size. Real Groq: the Coach logged progress and created a goal; the proof check judged public example files correctly.
- Blockers: Counting was not tried with a real person. Real Google sign-in was not repeated with the new screens. The Android app does not know the new kinds of goals.
- Next action: The user tries the website and the camera, then the Android app gets the same goals.

## 2027-01-01 14:23 — CLAUDE — DONE
- Task: Timer length is set with a slider instead of a number field, and the website's look is polished.
- Files: `client/src/{focus,today,goals,components,scenes,progress,rewards,city}/**`, `client/src/index.css`, two client tests.
- Decisions: The slider goes from 5 to 120 minutes in steps of 5. Quick-add buttons only fill in the field; nothing is saved until "Add". No new dependency.
- Checks: client lint, 57 tests and build. Seen in a browser at desktop and phone size; the slider was dragged and moved with the keyboard.
- Blockers: None.
- Next action: The user looks at it.

## 2027-01-01 14:56 — CLAUDE — DONE
- Task: One matching colour palette, total focused time, a futuristic city that grows with focus, and new timer and mood features.
- Files: `server/src/modules/{focus,journal,life}/**`, `client/src/{focus,scenes,today,progress,city,components,lib}/**`, `client/src/index.css`, tests, docs.
- Decisions: Colours follow one rule: every surface is a layer of the same blue, one yellow accent for what can be pressed, one colour per area (checked for colour blindness). The focus city is worked out from sessions and never loses anything. It belongs to no area. Sounds are made on the device. Mood and notes never reach the Coach. No new dependency.
- Checks: server lint and 209 tests; client lint, 65 tests and build. Seen in a browser at desktop and phone size on made-up data, also with 260 buildings (about 10 ms per picture).
- Blockers: The preview browser refuses real full screen, so only the page-filling view was seen. Sounds were measured, not heard. Android does not show labels, the city or mood yet.
- Next action: The user looks at it.

## 2027-01-01 15:20 — CLAUDE — DONE
- Task: Loading skeletons shaped like each page.
- Files: `client/src/skeletons/**`, all screens that load, `Scene3D.jsx`, `AppLayout.jsx`, `App.jsx`, `use-wallet.js`, `App.test.jsx`, `docs/ARCHITECTURE.md`.
- Decisions: Area names and titles are real text, everything else is a soft shape. No new dependency. They stand still with "reduced motion".
- Checks: client lint, 75 tests and build. Seen on a slowed connection at desktop and phone size, and measured against the loaded pages.
- Blockers: None. How many goals or tasks someone has is not known beforehand, so those cards can still change height.
- Next action: The user looks at it.

## 2027-01-01 15:26 — CLAUDE — DONE
- Task: Host the server on Render.
- Files: `server/package.json`, `server/package-lock.json`, `README.md`.
- Decisions: Use the service "Lifeverse" the user made (free plan, Singapore, branch `main`, folder `server`). Its first deploy failed because there was no `build` script. The new one only checks that all code and packages load. Node stays at 22. `NODE_ENV=production` and `TRUST_PROXY_HOPS=3` (Render has three proxies in front) were set on Render; secrets were entered there by the user.
- Checks: server lint and 209 tests; the build step and a start with production settings on a fresh copy.
- Result: Merged into `main` with the user's OK. Live at https://lifeverse-glfv.onrender.com, database connected.
- Blockers: None. The free plan sleeps after quiet minutes.
- Next action: Host the website, then add its address to `CORS_ORIGINS` on Render and to the Google client.

## 2027-01-01 16:46 — CLAUDE — REVIEW_REQUIRED
- Task: Count and close Reels and Shorts, an app icon, the website's exact screens in the app, and an APK for the live server.
- Files: `app/lib/**`, `app/test/**`, `app/android/app/**`, `client/src/{phone,reels,components,skeletons}/**`, `client/src/{App.jsx,index.css}`, `client/vite.config.js`, `client/test/phone.test.jsx`, docs.
- Decisions: See the decisions log for the WebView. The page never gets the session token; it asks the app. Reels uses an accessibility service limited to Instagram and YouTube, off until the user agrees and switches it on. Only daily totals are kept, on the phone. The Coach cannot reach it. Counts are called an estimate.
- Checks: client lint and 83 tests, `flutter analyze` and 28 tests, Kotlin unit tests, release build. Seen on an emulator with made-up data: icon, sign-in page, Today, menu, Coach, typing, back button, camera permission and picture. The Reels numbers, offline notice and settings were seen in a browser with a stand-in phone.
- Fixed on the way: in new browsers `window.scrollTo` returns a promise, and the page went blank because an effect returned it. The old WebView on the emulator did not show this. A test covers it.
- Not tested: the app on a real phone, real Google sign-in in this version, the real Instagram and YouTube apps, counting exercise in the app, losing the connection on a device, saving the data file. The emulator stalled while drawing 3D without a graphics chip, so speed is unknown.
- Blockers: None.
- Next action: The user opens the app on the phone and turns Reels on. Merge to `main` only with the user's OK.

## 2027-01-01 19:00 — CLAUDE — REVIEW_REQUIRED
- Task: Gym, home workouts by the AI, wake-up goal, weight and BMI, growth charts, weekly report, badges, profile with picture, a better Coach, a new mountain, and in the app: Reels by number with a shop, reminders, wake-up time from the phone, picture upload.
- Files: `server/src/modules/{fitness,weight,reports,reels,ai,habits,tasks,users,rewards}/**`, `client/src/**`, `app/lib/{reminders,web,focus,offline}/**`, `app/android/app/src/**`, tests, docs, `README.md`.
- Decisions: The Reels limit is a number of videos. Once reached, an easier one starts tomorrow; switching the feature off always works at once and costs nothing. More videos cost coins; the Coach cannot buy them. Reminders are set by the phone itself, no Firebase. Tasks pay by difficulty: the AI picks it, fixed amounts are in `rewards/rules.js`. OpenRouter's free models step in when Groq is over its limit. App version 1.1.0.
- Live problem found: the website at 17:10 and app 1.0.0 go blank (React error 130) for accounts with `gym` or `wake` goals, because the local server with the new code uses the same database. Unknown kinds are now harmless, and `ErrorBoundary.jsx` keeps an error to one page.
- Checks: server lint and 248 tests, client lint and 111 tests, `flutter analyze` and 30 tests, 17 Kotlin tests, release build. On an emulator with made-up data and a stand-in for Instagram: count, closing after the last allowed video, closing again on reopening, buying more, a task reminder on time with the app in the background and its tap, picture upload. Every page opened at phone width in a browser.
- Not tested: version 1.1.0 on a real phone, the real Instagram and YouTube, real Google sign-in in this version, the wake-up time with a real night, reminders after a restart, rep counting in the app, battery use. The home workout needs a connection.
- Blockers: The new app needs the new server, which goes live with the merge to `main`. The user adds `OPENROUTER_API_KEY` on Render.
- Next action: Merge to `main` only with the user's OK, then install the new APK.

<!-- HANDOFF_ENTRIES_END -->

## 2027-01-01 20:20 — CLAUDE — DONE
- Task: The app updates its own screens from the hosted website. The Reels counter can be dragged, restyled and closed (idea from BrainPal, with our own planet). App 1.2.0.
- Files: `client/scripts/list-files.js`, `client/src/{phone,reels}/`, `app/lib/screens/`, `WebPage.kt`, `CounterChoice.kt`, `CounterView.kt`, `ReelsOverlay.kt`, `render.yaml`.
- Decisions: Updates come from the static website, which never sleeps, and not from the API. A new version is on trial for one session. Closing the counter lasts until the next day and changes neither counting nor the limit.
- Checks: client lint and 114 tests, `flutter analyze` and 38 tests, Kotlin tests, release build. On an emulator with made-up data: update found, downloaded, shown and kept; a broken version was given up by itself; counter dragged, restyled, closed both ways and brought back. The server did not change.
- Blockers: None. Merged into `main` with the user's OK (ca726ca) and live. All 23 update files on Render match their checksums. Not tested: a real phone, and the real Instagram and YouTube.
- Next action: Install 1.2.0 once on the user's phone, which has 1.1.0. Later screens then arrive by themselves.

## 2027-01-01 20:50 — CLAUDE — DONE
- Task: The timer pays more coins: one a minute, more for longer timers, and none when stopped early (XP stays).
- Files: `server/src/modules/rewards/rules.js`, `server/src/modules/focus/service.js`, `client/src/focus/`.
- Decisions: The bonus counts for the whole session; exactly 25 minutes pay 25. The limit of 240 paid minutes a day stays. By the user's wish no screen mentions the bonus. Prices did not change, and earlier sessions are not paid again.
- Checks: server lint and 255 tests, client lint and 114 tests.
- Blockers: None.
- Next action: None.

## 2027-01-01 22:10 — CLAUDE — REVIEW_REQUIRED
- Task: Welcome pages with the creator's note, a floating plant instead of the mountain on the sign-in page, a new Google button, own dropdowns, calendar and time picker, a menu page on phones, inviting friends, weather on the home page, any number of Reels. App 1.3.0.
- Files: `client/src/{welcome,fields,invites,today,reels,profile,components,scenes}/`, `client/src/lib/location.js`, `server/src/modules/{invites,weather,reels,users,habits}/`, `PhonePlace.kt`, `MainActivity.kt`.
- Decisions: Nobody gets ready-made goals any more; goals that exist stay. Only the invited friend gets 100 coins, once. The weather follows the user's approximate location (about 10 km) or a chosen city, from Open-Meteo. The home page shows a bar for tasks instead of Wealth. Google's real button lies invisibly over ours. Older apps keep working and say that location needs the newest app.
- Checks: server lint and 276 tests, client lint and 121 tests, `flutter analyze` and 38 tests. Pages opened at phone and desktop size in a browser with made-up data. On an emulator: sign-in page, home, menu, Reels page, and the weather from the phone's location.
- Not tested: a real Google sign-in with the new button (it asks for Google's window, which the test browser blocks), and a real phone.
- Blockers: None.
- Next action: Merge to `main` with the user's OK, then install app 1.3.0 for the weather at the phone's location.

## 2027-01-01 21:33 — CLAUDE — DONE
- Task: The weather is removed again, as the user asked: the icon, the choice of a city, the routes, the profile's `place`, and the location permission of the app.
- Files: `client/src/today/`, `server/src/modules/{weather,users}/`, `app/android/`, `app/lib/web/web_bridge.dart`, docs.
- Decisions: The app is 1.3.1+5, so that it installs over a 1.3.0 that was handed out. Nobody needs to install it: the screens update themselves.
- Checks: server and client lint and tests, `flutter analyze` and `flutter test`.
- Blockers: None.
- Next action: None.

## 2027-01-02 21:30 — CLAUDE — DONE
- Task: The check of coding solutions turned down correct LeetCode code because of an empty list that the problem rules out.
- Files: `server/src/modules/ai/proof.js`, `server/test/goals.test.js`, `docs/AI_SPEC.md`.
- Decisions: The model judges only within the problem's own limits. The server also accepts code whose only flaw is an empty input, so the few problems that do allow one are judged mildly.
- Checks: server lint and tests. With the real models: correct and wrong sample solutions.
- Blockers: None.
- Next action: Merge to `main` with the user's OK.
