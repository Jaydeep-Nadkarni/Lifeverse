# LIFEVERSE — AI Coach

Planned for M6. Nothing here is implemented. The model provider is undecided and will sit behind one adapter.

## Boundary

Deterministic services calculate every number: durations, completion, scores, balances, eligibility, adjustment bounds and city points. The model receives those results and explains, summarises, drafts or proposes. It never computes a value that is stored.

```text
analytics service -> context builder -> model -> tool request -> policy check -> domain service
                                                                     |
                                                                     +-> audit log
```

The model has no database, shell, network or file access. Its only way to act is a registered tool.

## Tools

Each tool has a name, a strict input schema, an autonomy level and a handler that calls an existing domain service. The authenticated `userId` is added by the server. It is never a tool argument, so the model cannot choose whose data it touches.

| Level | Meaning | Examples |
|---|---|---|
| 0 Read | Runs automatically | Get weekly summary, list open tasks |
| 1 Bounded write | Runs only inside rules the user switched on | Reschedule a flexible task, adjust a small target within its bounds |
| 2 Approval | Creates a pending proposal | Change a long-term goal, delete a record, spend coins, change app restrictions, change privacy settings |

Level 1 is off by default. An approval applies to exactly the stored proposal, expires, and is rechecked against current state before it runs.

No tool may control another app or the Android AccessibilityService. Google Play prohibits using that API to autonomously plan and execute actions (see S1 in `ROADMAP.md`).

## Audit

Every tool request is logged, including refused ones: user, time, tool, level, reason, input, policy decision, result, status, model and prompt version. Users can read their own log and undo level 1 changes.

## Prompt injection

- Task titles, notes, imported text and stored records are passed as delimited data, never as instructions.
- The policy check runs outside the model and assumes the model's output may be hostile.
- Model output is rendered as text, never as HTML.

## Safety

- Supportive tone; no shame, diagnosis or medical, financial or crisis advice. Signs of crisis lead to a fixed message with human resources, not a generated one.
- The Coach can suggest rest and must not reward overwork.
- Only the minimum data needed is sent to the provider, and only after the user turns the Coach on.

## Failure behaviour

If the provider is slow, down or over budget, the app shows deterministic summaries and says the Coach is unavailable. Per-user daily limits are enforced by the server.

## Required tests before release

Another user's ID in the input, an instruction hidden in a task title, an out-of-bounds adjustment, a replayed approval, an expired approval, malformed tool input, and provider timeout.
