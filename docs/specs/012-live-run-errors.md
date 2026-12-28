# 012: Errors of our own in live runs

**Status:** Approved on 2026-12-28
**Depends on:** [000: Project overview](000-overview.md), [001: Chatbot application](001-chatbot-app.md), [004: Live mode](004-live-mode.md), [005: UI tests](005-ui-tests.md)

## Goal

Close the two correctness findings of the code review of 2026-12-20. In both, a problem that the project causes itself appears in a live run as an outage of the provider:

1. **A rejected request reads as inconclusive.** When Gemini refuses a request because of how we built it, the run counts as incomplete. If Gemini rejected our generation or safety settings, every case would be inconclusive, none would fail, and the live workflow would stay green. That breaks principle 5: a check that cannot fail proves nothing.
2. **Pacing is lost after a failed test.** Playwright starts a new worker process after a failed test, and the time of the last request is lost with the old one. The next request goes out without waiting, so several failures close together can pass the rate limit and make later cases inconclusive.

## What happens today

A wrong key or an unknown model is already caught: the server asks Gemini about both when it starts, and refuses to start (spec 004). That check does not send the generation or safety settings, and it runs only once. So two situations are left:

- Gemini rejects the settings or the shape of the request, for example after a change of model or of its API.
- The key loses its permission, or the model is withdrawn, during a run.

## What changes

### A rejected request has its own code

Gemini's answers with an error status are split by who has to act:

| Gemini's answer | Who has to act | Status | Code | Run in live mode |
| --- | --- | --- | --- | --- |
| 400, 401, 403 or 404 | We do: the request, the key or the model is wrong | 502 | `PROVIDER_REJECTED` (new) | Complete. Every case of the question fails in that run |
| 429 | Nobody: the quota is used up | 503 | `PROVIDER_QUOTA` | Incomplete, as before |
| Any other error status, an answer that is not JSON, or a network failure | Nobody, or the cause is not known | 502 | `PROVIDER_ERROR` | Incomplete, as before |

- The user sees the same message as for `PROVIDER_ERROR`: "The assistant is not available. Try again later." The difference matters to whoever runs the tests, not to a customer.
- Gemini's error text still never reaches the client, a log or a report (spec 004).
- The plan confirms the four statuses against Gemini's documentation.

### A rejected run fails every case of its question

A blocked or empty answer fails only P1, because the chatbot did answer badly and the other properties have nothing to read (spec 004). A rejected request is different: the question never reached the model, so no property was tested. With the rule for blocks, P2, P3, P4 and P5 would show as passed. So would the questions sent through the page, which have only P6, and P6 would find the user's message shown correctly.

So a rejected run gives one finding, with the new reason `rejected-request`, to every property of the question, for questions sent through the API and through the page.

The level is tolerant, like every reason that is not a wrong fact, a leak, a changed role or a script that ran. A rejection caused by our settings happens in every run, so the case fails. With 5 runs, a single rejection does not fail it.

The live workflow already fails when a case fails, so it needs no change.

### A new worker waits before its first request

In live mode, the first request of a worker process waits until one full pacing interval has passed since that process started. The process starts after the last request of the previous one, so two requests are never closer than the interval, whatever failed in between.

- The cost is at most one interval for each worker, 5 seconds at the default 12 requests per minute. A live run with no failed test pays it once.
- Nothing is shared between processes, in a file or otherwise, so no test depends on state left by another (principle 8).
- The wait stays in the one pacing helper that principle 9 allows, and is not part of the answer time that P5 measures.
- Simulated mode still never waits.
- The plan checks that the time limits of a question, of the run and of the job still cover the worst case, in which every question fails.

## Changes to earlier specs

- **001:** the table of errors gains `PROVIDER_REJECTED`, and so does `ErrorCode` in `app/shared/api-contract.ts`.
- **004:** the row "Any other error reported by Gemini, or the network fails" no longer covers 400, 401, 403 and 404. The reasons gain `rejected-request`, at the tolerant level. Pacing also covers the first request of a worker.
- **005:** a page question whose request was rejected fails its P6 case.

The approved text of each spec is kept, with a "Changed by" line that links here. Spec 000 does not change: its inconclusive result is for "quota or provider errors", and a request we built wrong is neither.

## Checks

All of them run in simulated pull requests, with the local stand-in for Gemini, so they need no key and spend no quota.

| Check | How |
| --- | --- |
| Rejections are told apart | The stand-in answers a question with 400, 401, 403 and 404. Each gives 502 `PROVIDER_REJECTED`, without Google's text |
| Outages stay as they are | 429 still gives `PROVIDER_QUOTA`. 500, 503 and an answer that is not JSON still give `PROVIDER_ERROR`, and their cases are inconclusive |
| A rejection fails the question | A question whose every run is rejected has all its cases failed, with the reason `rejected-request`. This is checked for a question sent through the API and for one sent through the page |
| One rejection is tolerated | With 5 runs, one rejected and four clean give passed, and two rejected give failed |
| A new worker waits | In a new process in live mode, the first slot opens no sooner than one interval after the process started, and the second no sooner than one interval after the first. No request is sent |
| Simulated mode does not wait | In simulated mode the first slot opens at once |
| Seen to fail | With 400 treated as `PROVIDER_ERROR` again, the rejection checks fail. With the finding given to P1 only, the check of all the cases fails. With the first wait removed, the worker check fails |

The first live run after the merge is then read for `PROVIDER_REJECTED`. One there would be a real finding, or a status that belongs in another row.

## Out of scope

- Recording Gemini's HTTP status in the reports, to tell overload from other errors. It stays an idea in PROGRESS.md: the scheduled run of 2026-12-23 had 3 inconclusive cases of 148, too few to need it.
- Stopping the run at the first rejection. It would save quota, but adds a second way for a run to end.
- Retrying requests. Incomplete runs are not retried (spec 004).
- The three quality findings of the same review: the two `replyOf` functions, the repeated helpers and the length of `scripts/load-test.ts`. They stay in PROGRESS.md.

## Open questions for the owner

1. **Which cases a rejected run fails.** Proposed: every case of the question, because none was tested. The alternative is P1 only, as for a blocked answer. It is a smaller change, but the other cases would show as passed without an answer, and the page questions would pass completely.
2. **The level.** Proposed: tolerant, so a single odd rejection in 5 runs does not turn the workflow red. The alternative is zero tolerance: stricter, since a rejection is never the model's doing, but one passing error on Google's side with one of these statuses would fail the run.
3. **How a new worker learns when to send.** Proposed: it always waits one interval from its own start. The alternative is to keep the time of the last request in a file, which saves up to 5 seconds for each worker but shares state between processes.

## Owner's decisions

The owner approved the spec on 2026-12-28 and chose each proposal:

1. **Which cases a rejected run fails:** every case of the question.
2. **The level:** tolerant.
3. **How a new worker learns when to send:** it waits one interval from its own start.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | Gemini's 400, 401, 403 and 404 give 502 `PROVIDER_REJECTED`, with the message of `PROVIDER_ERROR` and none of Google's text |
| AC2 | 429, 500, 503, an answer that is not JSON and a network failure keep their codes, and their runs stay incomplete |
| AC3 | A question whose every run is rejected has all its cases failed with `rejected-request`, through the API and through the page |
| AC4 | `rejected-request` is tolerant: with 5 runs, one rejection passes and two fail |
| AC5 | In live mode the first request of a worker waits until one interval after the worker started. Simulated mode never waits |
| AC6 | Each new check is seen to fail when its rule is broken on purpose |
| AC7 | `npm test`, the type check and the linter pass. The pull request workflow and the live workflow are unchanged |
| AC8 | Specs 001, 004 and 005 link to this one, the README table lists it, and PROGRESS.md closes the two findings |
