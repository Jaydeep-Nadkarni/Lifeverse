# LIFEVERSE

A personal life operating system for Android and web: daily goals in four areas of life, a growth overview, a separate timer, tasks, a small 3D world that grows with you, and an AI Coach that can set up and adjust goals for you.

| Folder | What it is | Settings |
|---|---|---|
| `server/` | Express API, connects to MongoDB | `server/.env.example` |
| `client/` | React website | `client/.env.example` |
| `app/` | Flutter Android app | `app/.env.example` |

Each folder stands alone, with its own dependencies. Product and engineering docs are in `docs/`.

## Run locally

Needs Node.js 22.22 or newer, and Flutter for the app. The app shows the website, so run `npm install` in `client/` before building it. In each folder, first copy `.env.example` to `.env`.

```sh
cd server && npm install && npm run dev                      # http://localhost:4000
cd client && npm install && npm run dev                      # http://localhost:5173
cd app && flutter run --dart-define-from-file=.env           # emulator or phone
```

Without MongoDB the server still starts, but nobody can sign in. Use Atlas or a local replica set: rewards need transactions, which a plain local MongoDB does not support. Tests use their own temporary MongoDB, which is downloaded on the first install.

## Set up Google sign-in

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and fill in the OAuth consent screen.
2. Create an OAuth client ID of type **Web application**.
3. Under **Authorized JavaScript origins**, add `http://localhost`, `http://localhost:5173` and, once hosted, the client's address. Until Google applies this, which can take minutes or longer, sign-in fails with "no registered origin".
4. Put the client ID in `GOOGLE_CLIENT_ID` (server) and `VITE_GOOGLE_CLIENT_ID` (client). The client secret is not used.
5. For the Android app, create a second OAuth client ID of type **Android** in the same project, with package name `com.lifeverse.app` and the SHA-1 of your signing key. For debug builds, get it with:

   ```powershell
   keytool -list -v -keystore "$HOME\.android\debug.keystore" -alias androiddebugkey -storepass android
   ```

6. Put the **web** client ID, not the Android one, in `GOOGLE_CLIENT_ID` in `app/.env`. The Android client only needs to exist.

## Set up the AI Coach

Optional. Without it the chat and the GitHub check say that they are not set up, and everything else works.

1. Create a key at [console.groq.com/keys](https://console.groq.com/keys).
2. Put it in `GROQ_API_KEY` in the server's settings, and nowhere else.

The free plan allows only a few requests a minute and a limited number a day, for all users together. Per user and day, LIFEVERSE allows 60 messages and 20 GitHub checks.

For when Groq is over its limit, you can add a key from [openrouter.ai/keys](https://openrouter.ai/keys) as `OPENROUTER_API_KEY`. Only free models that do not train on what they are sent are used, about 50 requests a day.

## Use the app on a phone

To use the app on a real phone, set `API_URL` in `app/.env` to this computer's address on your Wi-Fi, such as `http://192.168.1.20:4000`.

To make a file you can install, connected to the hosted server:

```powershell
cd app; flutter build apk --release --dart-define-from-file=.env --dart-define=API_URL=https://lifeverse-glfv.onrender.com --dart-define=WEB_URL=https://lifeverse-web.onrender.com
```

With `WEB_URL`, the app gets new screens by itself after each deployment of the website. A new file is needed only for changes in `app/`, and then the version in `app/pubspec.yaml` goes up.

The result is `app/build/app/outputs/flutter-apk/app-release.apk`. It is signed with this computer's debug key, so Google sign-in works only if that key's SHA-1 is registered (see above).

Before a handoff, run `npm run check` in `server/` and `client/`, and `flutter analyze` and `flutter test` in `app/`.

## Host it

Deploy the server first, because the client needs its address when it is built.

| | Server | Client |
|---|---|---|
| Host type | Any that keeps a Node.js process running | Any static site host |
| Root directory | `server` | `client` |
| Build command | `npm install && npm run build` | `npm ci && npm run build` |
| Start command or output | `npm start` | `dist` |
| Health check | `/api/v1/health` | — |
| Variables | `NODE_ENV=production`, `MONGODB_URI`, `CORS_ORIGINS`, `GOOGLE_CLIENT_ID`, `TRUST_PROXY_HOPS=1` (3 on Render), optional `GROQ_API_KEY`, `GROQ_MODEL` and `OPENROUTER_API_KEY` | `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID` |

1. Deploy the server with those variables. There is nothing to compile: its build step only checks that all code and packages load. It refuses to start if a required one is missing. `PORT` normally comes from the host.
2. Set `VITE_API_URL` to the server's address and deploy the client. Changing it later needs a new build.
3. Set the server's `CORS_ORIGINS` to the client's exact address, such as `https://lifeverse.example.com`.
4. Set the static host to serve `index.html` for unknown paths (often called a rewrite or single-page app setting). Without it, reloading a page like `/tasks` gives a 404.
5. Serve the client over `https`. Browsers allow the camera and notifications only there (and on `localhost`).
6. Open `/api/v1/ready` on the server. It says `ready` once MongoDB is connected.

For the Android app, set `API_URL` and `WEB_URL` in `app/.env` to the hosted server and website and run `flutter build appbundle --dart-define-from-file=.env`. A Play Store release also needs your own signing key, which is not set up yet.

Real `.env` files are ignored by git. Values in the client and app are public once shipped, so secrets belong only in the server.

# Agent Starter Pack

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
- Android: Flutter + Dart, Kotlin through platform channels where necessary.
- Backend: Express + MongoDB/Mongoose.
- JavaScript/JSX for web and backend, no TypeScript/TSX.
