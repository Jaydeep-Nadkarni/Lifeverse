# LIFEVERSE — Architecture

## Repository layout

npm workspaces with one lockfile for the JavaScript parts (ES modules). The Flutter app has its own Dart tooling and is not an npm workspace.

```text
apps/api                   Express modular monolith            exists (M0)
apps/web                   React + Vite + Tailwind             exists (M0)
apps/mobile                Flutter (Dart) + Kotlin             created in M2, not before
packages/shared-contracts  Constants shared by API and web     exists (M0)
docs/
```

`apps/mobile` is created in M2, once the API it depends on works. Flutter talks to Kotlin through platform channels: Kotlin does the native work and sends small results to Dart.

`shared-contracts` holds only values that both sides must agree on (pillar IDs, error codes). It has no dependencies and no business logic. Dart cannot import it, so the Flutter app will define the same values itself, with a test that fails if the two sides differ. Request validation stays in the API.

## Backend

```text
apps/api/src/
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
| Flutter | `flutter analyze` and `flutter test` (from M2) | Dart logic, widget states, offline queue, contract values |
| Native | Physical device, recorded results | Permissions, background behaviour, camera |

- `npm run check` runs lint, both test suites and the web build in parallel. It must pass before a handoff. From M2, Flutter checks run alongside it.
- Every user-owned endpoint needs a test proving a second user cannot access it.
- Unique-index behaviour must be tested on real MongoDB. A mock proves nothing about it.
- CI is not set up yet. When it is, it should run the same `npm run check`.
