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
| GET | `/me` | `{ id, displayName, timezone, createdAt }` |
| PATCH | `/me` | `displayName` (1–80 characters) and/or `timezone` (IANA name). Returns the profile. |

`DELETE /auth/session` and `/me` require `Authorization: Bearer <token>`.

## Planned for M1 (not implemented)

All of these require a bearer token.

| Method | Path | Notes |
|---|---|---|
| GET | `/habits` | `?includeArchived=true` optional |
| POST | `/habits` | `pillar`, `title`, `schedule`, `target` |
| PATCH | `/habits/:habitId` | Includes `archived: true` or `false` |
| PUT | `/habits/:habitId/records/:localDate` | `status`, optional `value`. Creates or replaces, so retries are safe. Future dates return 400. |
| DELETE | `/habits/:habitId/records/:localDate` | Returns the day to "not recorded". 204 even if absent. |
| GET | `/tasks` | `?status=&dueBefore=&cursor=&limit=` (limit 1–100, default 50) |
| POST | `/tasks` | Optional `clientId`; repeating it returns the original task |
| PATCH | `/tasks/:taskId` | Includes `status` |
| DELETE | `/tasks/:taskId` | 204 |
| GET | `/dashboard` | `?date=` defaults to today in the user's timezone |

### Dashboard response

```json
{
  "data": {
    "localDate": "2027-01-04",
    "timezone": "Asia/Kolkata",
    "pillars": [
      {
        "pillar": "health",
        "habits": [
          { "id": "…", "title": "Walk", "target": { "value": 30, "unit": "minutes" }, "record": null }
        ],
        "summary": { "scheduled": 1, "completed": 0, "partial": 0, "skipped": 0, "notRecorded": 1 }
      }
    ],
    "tasks": { "due": [], "overdue": [], "completedToday": 0 }
  }
}
```

All four pillars are always present. There is no score in M1: the formula is a product decision that belongs with rewards in M3.
