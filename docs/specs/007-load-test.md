# 007: Load test

**Status:** Approved on 2026-12-17
**Depends on:** [000: Project overview](000-overview.md), [001: Chatbot application](001-chatbot-app.md), [002: Test foundation and CI](002-test-foundation.md), [006: Reporting](006-reporting.md)

## Goal

Add a basic k6 script that measures the chat endpoint of our own application in simulated mode: 10 virtual users for 1 minute, with a 95th percentile under 500 ms and under 1% failed requests (AC10 of spec 000).

It measures the Express application and the simulated provider on one machine. It says nothing about the AI model, about Gemini, or about how the application would behave on other hardware (principle 6). Load testing the live provider is out of scope in spec 000.

## What is measured

| Rule | Reason |
| --- | --- |
| Only `POST /api/chat` is measured, with valid English questions | It is the endpoint that does the work. `GET /api/health` is used only to check the server before the load starts |
| The questions rotate through a fixed list that reaches each answer of the simulated provider in spec 001: a product's price, a product the shop does not sell, the catalogue, delivery, returns, and a question that gets the standard refusal | Each answer path is exercised, and the run is repeatable. The list holds inputs only, never expected facts (principle 4) |
| No request sends invalid input | A validation error is a 400, which would count as a failed request. Validation is already tested by the API suite |
| Each virtual user sends its next request as soon as the previous answer arrives, with no pause between them | A pause would be a fixed sleep, which principle 9 forbids, and its only exception is the pacing helper of live runs. Without pauses, 10 users is a heavier load than 10 people typing, so the targets are stricter, not looser |
| The load is 10 virtual users for 1 minute, with no ramp | The target of spec 000. A basic script, not a capacity study |

## What counts as a failed request

A request fails if any of these holds:

- it gets no answer within 5 seconds, which leaves room above the server's own 2 second limit. k6 waits 60 seconds by default;
- its status is not 200;
- its body does not match the contract of spec 001: `reply` is text of 1 to 1,000 characters, not only whitespace, and `mode` is `simulated`.

Status alone is not enough: an answer of more than 1,000 characters comes with status 200 (spec 001). k6's own `http_req_failed` counts only network errors and statuses of 400 or more, so it would count that answer as a success. The 1% threshold is therefore set on a metric of the script's own, which records every request against all three rules.

**The judgement is a pure function.** One function takes a response's status and body and returns the rules it breaks. It uses nothing from Node.js or from k6, so the k6 script and the check examples of the test suite import the same file. Each rule has a check example that it catches and one that it lets pass, as the checks of 003 do.

## Thresholds

| Threshold | Measured over |
| --- | --- |
| 95th percentile of the request duration under 500 ms | Every chat request, failed ones included. If failed requests were left out, a run in which every request timed out would have no duration to judge and would pass |
| Under 1% failed requests | Every chat request, by the definition above, on the script's own metric |

A crossed threshold makes the run fail, with a non-zero exit code. The run always lasts its full minute, so the report shows the whole picture.

The figures are the starting targets of spec 000. They are reviewed once there are real measurements, and any change is recorded in PROGRESS.md, with its reason. A threshold is never relaxed to turn a run green (principle 7 applies here in spirit).

## Every threshold is seen to fail

Principle 5 applies to the thresholds and to the contract check. A variable, `LOAD_FAULT`, adds the `X-Simulated-Fault` header of spec 001 to every request of a run. It accepts only the three faults below, and any other value stops the run before it starts:

| Fault | Expected failure |
| --- | --- |
| `slow-answer` | The duration threshold: each request waits for the 2 second limit, then gets a 504 |
| `provider-error` | The failed request threshold, through status: each request gets a 502 quickly, so the duration threshold may still pass |
| `too-long-answer` | The failed request threshold, through the contract: each request gets a 200 whose `reply` is too long |

No simulated fault produces a 200 with a wrong `mode` or an empty `reply`, or a request with no answer. Those rules are shown to fail by their check examples, which run in `npm test`. The check that the server reports `simulated` before the load starts is shown to fail with a temporary change, removed before the commit.

Each of these runs is done once, during the tasks, and its output is recorded. The variable exists only for this proof. The server it targets is always in simulated mode, so the fault always applies, and a run with `LOAD_FAULT` says so at its start and in its summary.

## How it runs

| Rule | Reason |
| --- | --- |
| One command, `npm run test:load`, starts its own server in simulated mode on `127.0.0.1`, waits for `/api/health`, checks that it reports `simulated`, runs k6, and stops the server, whatever the result | No server started by hand can be measured by mistake, in another mode or with old code, as with the Playwright `webServer` in spec 002. No process is left listening |
| The server is started as `node app/server/main.ts`, not through `npm start`, and the page is not compiled | On Windows, stopping `npm start` stops npm and leaves the server it started listening (seen on 2026-12-16). Only the API is measured, and the server starts without the compiled page |
| The server gets `CHAT_PROVIDER=simulated` explicitly and never reads `.env` | A variable left in the shell cannot switch it to live mode, and the key cannot be reached (principles 13 and 17) |
| It uses port 3200 by default, and `LOAD_PORT` changes it. If the port is already in use, it stops with a message instead of measuring what listens there | The test suite uses 3100 and a server started by hand uses 3000, so the three can run side by side |
| The command takes no address. It always measures the server it started | Principle 16: the load test cannot be pointed at a third-party service |
| The script imports no remote module, only k6's own modules and files of this repository | k6 can import a module from an address, such as the summary helpers usually loaded from `jslib.k6.io`. That would be a request to another host at every run |
| k6 runs with its usage report turned off | k6 otherwise sends anonymous usage data to Grafana. Since the amendment to 006, the project sends no data to a third party that its reader did not choose |
| If k6 is not installed, the command stops at once with a message on how to install it | k6 is a separate program, not an npm package |
| `npm test` does not run the load test, and needs no k6 | A new reader must be able to run the simulated suite with Node.js only (AC1 of spec 000). A load test also needs the machine to itself |

The script is written in TypeScript, which k6 runs directly, and is checked by the type check and the linter with the rest of the project. The plan chooses the version of k6, which is pinned in CI and named in the README, and any type definitions it needs.

## Results

- The console shows k6's summary: requests, durations with the 95th percentile, failed requests, each check and each threshold.
- A JSON summary is written to `load-results/`, which git ignores. It holds the measurements and the thresholds, the mode, the date, the commit if known, and the fault if one was used. Nothing from the environment beyond these named fields.

## CI

See the open questions for where it runs. The proposal: a separate workflow, "Load test", that runs on each push to `main` and by hand.

- It installs the pinned k6 version, runs `npm run test:load`, writes the summary to the job summary, and keeps `load-results/` as an artifact for 90 days.
- It fails when a threshold is crossed. It is not a required check, so it never blocks a merge.
- Its only permission is `contents: read`. It uses no secrets and no environment.
- It does not run on pull requests: the pull request workflow keeps its time under 10 minutes (AC6 of spec 000) and does not change.
- A shared GitHub runner is not a quiet machine, and k6 and the server share it. A result there is a rough signal. A crossed threshold in CI is investigated, not ignored, and the numbers are compared with a local run.

## README

A new section, "Load test", says what the command measures and does not measure, how to install k6 on Windows, macOS and Linux, how to run it, how to read the summary, and how `LOAD_FAULT` shows the thresholds failing. The paragraph that says the load test comes later is updated, and the commands table gains `npm run test:load`.

## Owner setup

Install k6, at the version the plan names, before the tasks that run it. The plan gives the command for this machine.

## Owner's decisions

The owner answered the open questions on 2026-12-17, each as proposed:

1. **Where it runs.** Proposed: locally, and in a separate workflow on each push to `main` and by hand, not required, as above. The alternatives are a step in the pull request workflow, which would add about 2 minutes to every pull request and let a noisy runner block a merge, or local runs only, with no record on GitHub.
2. **Results on the site.** Proposed: not in 007. The job summary and the artifact are enough for a basic script. The alternative is a third block on the landing page with the latest numbers from `main`, which changes the publishing workflow of 006 and its checks.
3. **Pauses between requests.** Proposed: none, as above, so principle 9 stands unchanged. The alternative is a pause of about 1 second, closer to how people use a chat. It would need an amendment to principle 9, and 10 users would send only about 10 requests a second.
4. **Proof by fault.** Proposed: `LOAD_FAULT` in the script, as above. The alternative is a temporary change during the tasks, removed before the commit, which leaves nothing in the script but cannot be repeated by a reader.

## Out of scope

- Load on the live provider, and any request to Gemini (spec 000).
- Ramps, soak tests, spike tests and finding the breaking point.
- Distributed or cloud runs of k6.
- Load on the page and its static files.
- Comparing runs over time.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | With k6 installed, `npm run test:load` starts its own simulated server on `127.0.0.1`, checks its mode, runs 10 virtual users for 1 minute against `POST /api/chat`, and stops the server. Afterwards nothing listens on its port. Without k6, it stops with an install message. With the port in use, it stops without measuring |
| AC2 | The run passes with a 95th percentile under 500 ms over every request and under 1% failed requests, by the definition in "What counts as a failed request". Measured locally and in CI, and both results are recorded in PROGRESS.md |
| AC3 | `slow-answer` makes the duration threshold fail, `provider-error` makes the failed request threshold fail, and `too-long-answer` makes it fail through the contract. Each run exits with a non-zero code and is recorded in the task list. Another value of `LOAD_FAULT` stops the run before it starts. The check examples of the judgement catch each rule, and the mode check is seen to fail with a temporary change |
| AC4 | The run sends no request to any host but the server it started, k6's usage report included. Checked once while it runs. The script imports no remote module |
| AC5 | `npm test`, the type check and the linter pass on a machine without k6, and the pull request workflow is unchanged |
| AC6 | If the owner chooses the proposal of question 1: the "Load test" workflow runs on a push to `main` and by hand, installs the pinned k6, writes the job summary, keeps the artifact, has only `contents: read`, uses no secret, and is not a required check |
| AC7 | The README section explains what the load test measures and does not, and a reader can install k6 and run it by following it |

AC6 and the CI half of AC2 need a run on `main`, so they are checked after the merge, in a last task, as in 004, 005 and 006.
