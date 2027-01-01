# LIFEVERSE — Roadmap

Each milestone ends with something that runs and passes the checks listed in `ARCHITECTURE.md`.

| Milestone | Outcome | Depends on |
|---|---|---|
| **M0 Foundation** | Server health and readiness, client and app status screens, env handling, lint, tests, builds | — |
| **M1 First slice** | Sign-in, profile, pillars, habits and records, dashboard, tasks (API and web) | M0 |
| **M2 Android slice** | Google sign-in and the M1 slice on Android, with an offline queue | M1 |
| **M3 Focus and rewards** | Focus sessions, ledger, XP, coins, pillar scores | M1, score formula, S2 |
| **M4 Planning** | Nested tasks, reminders, measurable goals, 1% growth | M3 |
| **M5 City** | Persistent four-district city | M3, S4 |
| **M6 AI Coach** | Explanations, plans, approved actions, audit | M4 |
| **M7 Wellbeing** | Usage insight, optional limits | M2, S1 |
| **M8 Fitness** | On-device rep counting | S3 (Android only) |

## M1 build order

All built, and real Google sign-in works on the web.

1. Local-date module (pure functions, no dependencies)
2. Google sign-in, sessions and profile, on server and web
3. Habits and habit records
4. Tasks
5. Dashboard endpoint
6. Web dashboard, habit and task screens

## M2 progress

Built: the whole website inside the Android app (see `ARCHITECTURE.md`), with Google sign-in, offline use of Today and tasks, and an alert when a focus session ends. Still open: the S2 tests of that alert, and a release signing key for the Play Store.

## M3 progress

Built on server and web: focus sessions, the coin and XP ledger, levels, and rewards for habits, tasks and focus. Achievements too.

## Website progress (M4, M5, M6, M8)

Built on server and web: six kinds of daily goals with optional 1% growth, scores and growth per area, nested tasks with times and reminders, the timer without an area, total focused time with labels, the focus city, sounds and breaks, a private daily mood and note, the 3D worlds and city, achievements, the Coach, GitHub proof checks, rep counting with the camera, data export and account deletion.

- A score is the average share of the target reached on recorded days. Days without a record do not count, and below three records there is no score.
- On the web, reminders work only while the website is open in a tab. The Android app also gives them while it is closed.
- Rep counting was tested with made-up body positions and a stand-in video, not with a real person yet.

Added later: gym and wake-up goals, home workouts, weight and BMI, the heat map, the web graph, the weekly report, badges and a picture in the profile, and the difficulty of tasks.

The Android app has all of these.

## M7 progress

Built in the Android app: counting Instagram Reels and YouTube Shorts, and closing them after the number of videos the user chose. More can be bought with coins. See S1 for what is open.

## Feasibility spikes

Each spike is a throwaway test on a physical Android phone with written results. The dependent milestone does not start until its spike has an answer.

### S1 — Reels detection and restriction (highest risk)

- Usage access reports time per app. It does not tell us which screen inside an app is open, so it cannot separate Reels from the rest of Instagram.
- Finer detection would need an AccessibilityService reading other apps' screens. It would break whenever those apps change their layout, so any count is an estimate.
- Policy: a non-accessibility app must show a separate in-app disclosure, obtain consent and complete a Play Console declaration with a video. Google also prohibits using the API to autonomously initiate, plan and execute actions. We found no explicit Google ruling on blockers or wellbeing apps, so approval is uncertain. [Google Play policy](https://support.google.com/googleplay/android-developer/answer/10964491?hl=en)
- Test: usage-access accuracy against a stopwatch; whether a short-video screen can be recognised in two apps; false positives; battery cost.
- Decided: an accessibility service limited to Instagram and YouTube. It recognises the player by the names of its parts, which both installed versions have (Instagram 461, YouTube 21.51).
- Measured on an emulator (Android 15) with a stand-in for Instagram that has the same part names: 1 opened, 4 swiped, comments scrolled, 1 seen again and 1 new gave exactly 6. The home feed was not counted. With limit 0 the player closed at once and the feed still worked. That was before the limit became a number of videos; the new rules have unit tests only.
- Still open: the real apps, a limit that runs out while watching, the counter above the video, and battery cost. For the Play Store also the declaration and the video.
- Fallback, not built: per-app time limits and self-set reminders using usage access only.

### S2 — Background reliability

- Foreground services must declare a type and its permission. `dataSync` and `mediaProcessing` services are limited to six hours, and Android 16 applies runtime quotas to jobs started from a foreground service. [Service changes](https://developer.android.com/develop/background-work/services/fgs/changes), [timeouts](https://developer.android.com/develop/background-work/services/fgs/timeout)
- Decided: no foreground service. The timer is only a start time on the server, so the phone needs one alarm for the end. `USE_EXACT_ALARM` is limited to alarm, timer and calendar apps, so we ask the user for `SCHEDULE_EXACT_ALARM`, which Android 14 and later deny by default. Without it the alert still comes, but may be late. [Alarm rules](https://developer.android.com/about/versions/14/changes/schedule-exact-alarms), [Play policy](https://support.google.com/googleplay/android-developer/answer/16558241)
- Test: a 60-minute session with the screen off, after swiping the app away, after a reboot, and on a phone brand with aggressive battery management.
- Measured on a Samsung A35 (Android 17), 5 minutes, app in the background, charging, exact alarms not allowed: the alert came 3 min 45 s late, at the end of the window Android gave it. The session itself kept its full time.
- Design rule either way: store start time and compute elapsed time from timestamps. A killed process must not lose a session.

### S3 — Pose estimation

- Google provides Pose Landmarker for Android natively. [Android guide](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker/android) Flutter plugins exist for MediaPipe and for ML Kit ([`google_mlkit_pose_detection`](https://pub.dev/packages/google_mlkit_pose_detection)), but they are community packages and we have not tested any.
- Decided: MediaPipe runs inside the page, on the web and in the app alike (see `ARCHITECTURE.md`). If that proves too slow on phones, the alternative is a small Kotlin module of our own (CameraX plus MediaPipe).
- Test: frame rate, heat over 10 minutes, and count accuracy for squats and push-ups against a manual count, in good and poor light.

### S4 — 3D city renderer

- Candidates: [`thermion`](https://github.com/nmfisher/thermion) (wraps the Filament engine; its Android build is arm64 only), [`flutter_scene`](https://pub.dev/packages/flutter_scene) (built on Flutter's own renderer, still marked early preview), Three.js in a WebView, and Unity as an embedded module.
- Decided: Three.js, on the web and in the app's WebView. It is the only candidate that shares the scenes.
- Test: the same 200-building scene on a mid-range phone. Record frame rate, memory, app-size increase, start-up time and behaviour when leaving and returning to the screen.
- Unity is considered only if the others miss the target, as `CLAUDE.md` requires a documented reason.

### Suggested order

S2 and S4 early in M2, because M3 and M5 depend on them. S1 before any wellbeing UI is designed. S3 last.

## Android setup notes for M2

Found on the development machine at M0: SDK platforms 34–36, build tools 35 and 36, NDK 28.2. Still to fix: `ANDROID_HOME` is not set, `adb` is not on `PATH`, and `java` on `PATH` is 17 while `JAVA_HOME` points to 21. Two Flutter copies exist (`C:\Users\jayde\develop\flutter`, which is on `PATH`, and `C:\flutter`); use the one on `PATH`. Run `flutter doctor` before starting M2.
