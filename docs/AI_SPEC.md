# LIFEVERSE — AI Coach

Implemented on server and web in `server/src/modules/ai`. The model is `openai/gpt-oss-120b` at Groq. When it is over its limit or down, `openai/gpt-oss-20b` steps in, and then free models at OpenRouter that do not train on what they are sent (if `OPENROUTER_API_KEY` is set; about 50 requests a day). `providers.js` is the only file that knows the providers.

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
| 0 Read | Runs automatically | `get_progress`, `show_support_message` |
| 1 Bounded write | Runs by itself while the user allows it | `create_goal`, `change_goal`, `log_progress`, `log_workout`, `create_task`, `reschedule_task`, `complete_task`, `remember` |
| 2 Approval | Creates a pending proposal | `delete_task`; also `change_goal` when a target jumps by more than half or the goal is a total to save up |

The Coach is off until the user turns it on. Level 1 is then allowed, because the user asked for a Coach that acts by itself; it can be switched off for goals and tasks separately. At most 15 automatic changes a day, and each can be undone. There is no tool for spending coins, deleting records, or changing settings. An approval applies to exactly the stored proposal, expires, and is rechecked against current state before it runs.

No tool may control another app or the Android AccessibilityService. Google Play prohibits using that API to autonomously plan and execute actions (see S1 in `ROADMAP.md`).

## Audit

Every tool request is logged, including refused ones: user, time, tool, level, reason, input, policy decision, result, status, model and prompt version. Users can read their own log and undo level 1 changes.

## Prompt injection

- Task titles, notes, imported text and stored records are passed as delimited data, never as instructions.
- The same holds for code from GitHub.
- The policy check runs outside the model and assumes the model's output may be hostile.
- Model output is rendered as text, never as HTML.

## Safety

- Supportive tone; no shame, diagnosis or medical, financial or crisis advice. Signs of crisis lead to a fixed message with human resources, not a generated one.
- The Coach can suggest rest and must not reward overwork.
- Only the minimum data needed is sent to the provider, and only after the user turns the Coach on: goals, progress, scores, weight trend and BMI, the last workouts, what it was asked to remember, open task titles and the last messages. Never the name, email, notes or private goals.

## Checking proof

For goals of the kind `proof`, the server opens a GitHub link (only `raw.githubusercontent.com` and `api.github.com`, up to three files and 12,000 characters) and asks the model whether the code solves the problem. The model answers in a fixed form, and the server decides what counts. Only inputs that the problem itself allows matter. Code whose only flaw is an empty input counts, because models often remember that limit wrongly. The code is judged by reading, not by running it, so a wrong verdict is possible. The user sees before sending that the code goes to Groq.

## Other uses of the model

Each of these works without the model too, with fixed rules instead.

- **Difficulty of a task** (`rate.js`): the model picks easy, medium or hard. What each pays is fixed in `rewards/rules.js`.
- **Home workout** (`fitness/plan.js`): the model picks the exercises, also by BMI and earlier workouts. `fitness/rules.js` keeps every amount, set and count within bounds.
- **Weekly report** (`reports/`): the model writes multiple-choice questions about amounts and a short text. Every number in the report is calculated by the server.

BMI is calculated by the server from the height and the last known weight. The Coach may use it to choose gentler exercises and must not judge the body or diagnose.

## Failure behaviour

If the provider is slow, down or over budget, the app shows deterministic summaries and says the Coach is unavailable. If it fails after something was already done, the user still sees what was done. Per user and day the server allows 60 messages, 20 proofs, 40 task ratings, 10 reports, 5 sets of questions and 5 home workouts.

## Required tests

All in `server/test/coach.test.js` and `goals.test.js`. Another user's ID in the input, an instruction hidden in a task title, an out-of-bounds adjustment, a replayed approval, an expired approval, malformed tool input, and provider timeout.
