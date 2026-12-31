# LIFEVERSE — Architecture

## Repository layout

Three self-contained folders. Each has its own dependencies, lockfile, env file and deployment, and none imports code from another.

```text
server/   Express modular monolith
client/   React + Vite + Tailwind
app/      Flutter (Dart) + Kotlin
docs/
```

The HTTP API in `API_SPEC.md` is the only contract between them. Where the client or app needs a fixed value such as a pillar ID, it defines its own copy.

In `app/`, Flutter talks to Kotlin through platform channels: Kotlin does the native work and sends small results to Dart.

## Configuration

| Folder | Variables | When read |
|---|---|---|
| `server/` | `NODE_ENV`, `PORT`, `LOG_LEVEL`, `MONGODB_URI`, `CORS_ORIGINS` | At start; validated in `src/config.js` |
| `client/` | `VITE_API_URL` | At build; the build fails without it |
| `app/` | `API_URL` | At build, through `--dart-define-from-file=.env` |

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

### Domain events

When rewards arrive in M3, services will emit in-process events such as `habit.recorded`. Handlers must be idempotent. An in-process event is lost if the process dies, so anything that awards coins or XP must either write its ledger entry in the same transaction or be recoverable by a reconciliation job. Redis/BullMQ is added only when a scheduled or retried job needs it (reminders in M4 are the likely trigger).

## Identity (proposed, needs approval)

Firebase Authentication handles credentials. Clients send its ID token as `Authorization: Bearer`. The API verifies the token, then maps the Firebase UID to our own `User._id`. Only that internal ID is used elsewhere, so the provider can be replaced.

The verifier is injected into `createApp`. Tests use a fake verifier; there is no bypass flag in production code.

## Time

- Instants are stored in UTC.
- A "day" is a `localDate` string (`YYYY-MM-DD`) computed in the user's IANA timezone and stored when the record is written. Changing timezone later never moves old records.
- Scheduling logic works on `localDate`, never on 24-hour arithmetic, because of daylight-saving changes.

## Offline and sync (Android, M2)

The server is the source of truth. Offline writes use naturally idempotent requests (`PUT` a habit record for a day) or a client-generated UUID (`clientId` on tasks). Replaying a queue must not create duplicates. Conflict rule for M2: last write received wins, with `updatedAt` returned so the client can show the result.

## 3D city

City state is plain data from the API (`district`, `level`, `buildings[]`). Renderers consume it through one interface:

```text
CityRenderer { load(cityState), update(cityState), focusDistrict(pillar), dispose() }
```

No renderer is chosen yet. See spike S4 in `ROADMAP.md`. A 2D fallback is required for devices that cannot run it.

## Security baseline

- Secrets come from environment variables. `.env` is ignored by git.
- Input is validated with zod before it reaches a service. Unknown fields are rejected.
- Browsers may call the API only from the origins in `CORS_ORIGINS`.
- Errors return a stable code and request ID, never a stack trace or driver message.
- `Authorization` and cookie headers are redacted from logs.
- M1 adds rate limiting together with the first authenticated routes.
- Account export and deletion ship before any public release.

## Test and build strategy

| Level | Tool | Scope |
|---|---|---|
| Unit | Vitest | Services, date rules, scoring, ledger |
| HTTP | Vitest + Supertest | Validation, error shape, auth, ownership |
| Persistence | Vitest + real MongoDB | Unique indexes, idempotency, transactions (from M1) |
| Web components | Vitest + Testing Library | Loading, empty, error and success states |
| Flutter | `flutter analyze` and `flutter test` | Dart logic, widget states, offline queue (M2) |
| Native | Physical device, recorded results | Permissions, background behaviour, camera |

- Run `npm run check` in `server/` (lint, tests) and `client/` (lint, tests, build), and `flutter analyze` and `flutter test` in `app/`. All must pass before a handoff.
- Every user-owned endpoint needs a test proving a second user cannot access it.
- Unique-index behaviour must be tested on real MongoDB. A mock proves nothing about it.
- CI is not set up yet. When it is, it should run the same commands, one job per folder.
