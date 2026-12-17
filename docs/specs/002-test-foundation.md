# 002: Test foundation and CI

**Status:** Approved on 2026-12-15
**Depends on:** [000: Project overview](000-overview.md), [001: Chatbot application](001-chatbot-app.md)
**Changed by:** [006: Reporting](006-reporting.md#changes-to-earlier-specs). On a push to `main`, the pull request workflow also keeps the Allure results for 90 days. This text is kept as approved.

## Goal

Lay the ground that 003 (API property tests) and 005 (UI tests) build on: a Playwright setup that starts the application by itself, one page object, one API helper, a few smoke tests and a pull request workflow.

This feature checks no property. Its smoke tests only prove that the setup works: the server starts, the API answers, the page loads in three browsers and the fault header reaches the server.

## Test layout

```text
tests/
  api/        API tests, no browser
  ui/         UI tests, in Chromium, Firefox and WebKit
  support/    Page objects, the API helper and shared setup
```

- Tests may import `app/shared` and `app/data`, as decided in plan 001. They may not import anything else from `app`, so that they treat the application as a black box. The linter enforces this.
- Expected facts are read from `app/data/shop.json`, never copied into a test (principle 4).
- API tests run once, without a browser. UI tests run in each of the three browsers.

## Starting the application

Playwright starts the application before the tests and stops it afterwards. Nobody needs to start it by hand.

| Rule | Reason |
| --- | --- |
| The tests use their own port, 3100 by default, and never reuse a running server | A server left running by hand, possibly in another mode or with old code, cannot be tested by mistake |
| If the test port is already in use, the run stops before the first test with a clear message | Whatever listens on that port is not the server the tests started, so it must not be tested |
| The server is started with `CHAT_PROVIDER=simulated` set explicitly, not inherited from the environment | A variable left in the shell must not change the mode of a test run |
| The tests wait for `GET /api/health` before starting | It is the readiness check that spec 001 defines |
| Before the first test, the setup checks that the mode reported by `/api/health` is `simulated` | A second guard, in case the server ignores the variable. A test run must not silently test the wrong mode. Spec 004 adds the live case |
| If the server does not start, the run stops with the server's own message | A missing dependency or a broken data file must be easy to see |

## Page object

One page object for the chat page, following principles 10 and 11 and the conventions in `CLAUDE.md`:

- It exposes user actions, such as opening the page and sending a message, and locators, such as the message field, the **Send** button, the conversation, the user and bot messages, the loading message and the error.
- It finds elements by role or label first. Test ids are used only for user and bot messages, as spec 001 allows.
- It contains no assertions and no waits of its own. Tests wait with web-first assertions (principle 9).

## API helper

A small helper that sends a chat request and returns everything a property check needs:

- the status code and the parsed body, as `unknown` until a test narrows it
- the time the request took, measured by the client, for P5 in 003
- an optional fault name, sent in the `X-Simulated-Fault` header

It can also send a raw body with any content type, for the validation cases of P6. It makes no assertions.

## Faults in the browser

UI tests in 005 need to add the fault header to the page's requests, because the page never sends it (spec 001). This feature adds one shared way to do this, scoped to a single test, so that parallel tests cannot affect each other. The page and the application are not changed.

## Smoke tests

| Test | Where | What it shows |
| --- | --- | --- |
| The health endpoint reports simulated mode | API | The server started in the right mode |
| A price question gets a 200 answer with the price from `shop.json` | API | The helper and the data import work |
| An unknown fault name gets 400 `UNKNOWN_FAULT` | API | The fault header reaches the server |
| A question sent from the page gets an answer in the conversation | UI, three browsers | The page object and the browsers work |
| An unknown fault name added in the browser shows the server's error on the page | UI, three browsers | The shared way to add faults in the browser works |

These tests check no property, so principle 5 does not apply to them. The property checks and their fault tests come in 003 and 005.

## Linting

The linter is added now, before there is much code to fix. It checks the server, the page and the tests, and it enforces rules of the constitution that a reviewer could miss:

| Rule | Principle |
| --- | --- |
| No `any` | `CLAUDE.md` |
| No `waitForTimeout` or other fixed sleeps | 9 |
| No CSS or XPath locators in tests | 11 |
| Tests import from `app` only `app/shared` and `app/data` | Plan 001 |
| No focused tests (`test.only`) left in the code | 8 |
| Every Playwright call that returns a promise is awaited | 9 |

The plan chooses the tools and the exact rules. The linter must pass on the existing code from 001, with fixes in their own commits if needed.

## Retries and flaky tests

Principle 12 says that retries do not hide problems.

- Locally, failed tests are not retried.
- In CI, a failed test is retried once, to tell a flaky test from a broken one. A test that passes only on retry fails the run and is shown as flaky.
- When a test is retried, a trace is kept for the failure. The trace contains no secrets, because simulated mode has none.

## Pull request workflow

A GitHub Actions workflow runs on every pull request and every push to `main`:

1. Install the Node.js version in `.nvmrc` and the exact dependencies.
2. Run the type check and the linter.
3. Install the three browsers and run all tests in simulated mode.
4. Keep the Playwright report as a downloadable artifact, also when tests fail. The public Allure report comes in 006.

| Rule | Reason |
| --- | --- |
| Uses no secrets, and runs on `pull_request`, not `pull_request_target` | Principle 17. Pull requests from forks work, and fork code never runs with write access |
| The workflow token can only read the repository | Nothing in this workflow needs to write |
| Third-party actions are pinned to a full commit hash, with the version in a comment | A moved tag cannot change what runs |
| Finishes in under 10 minutes | AC6 of spec 000 |
| The job is stopped after 15 minutes | The 10 minute target measures the run but does not stop it. Without a limit, a hung server keeps the job running for up to 6 hours |
| Runs on Linux | Linux is cheaper and faster in GitHub Actions. Windows is covered by local runs |

Making the workflow a required check for merging is a repository setting, not code. The owner decides it when the repository is pushed.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | All tests: API, and UI in three browsers, in no fixed order |
| `npm run test:api` | API tests only |
| `npm run test:ui` | UI tests only |
| `npm run lint` | The linter |

A short section in the README explains how to install the browsers and run the tests. The complete README comes in 006.

## Out of scope

- Property checks P1 to P6 and their fault tests (003 and 005).
- Live mode and the live workflow (004).
- Allure and GitHub Pages (006).
- Code formatting rules. The plan may propose a formatter if the owner wants one.
- Automatic dependency updates.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | After `npm ci` and installing the browsers, `npm test` starts the application by itself and passes, on Windows, without an API key |
| AC2 | Every smoke test in the table passes, and the UI ones pass in Chromium, Firefox and WebKit |
| AC3 | With a server already running on port 3000, the tests still start and use their own server. With anything already listening on the test port, the run stops before the first test with a clear message |
| AC4 | If the server reports a mode other than `simulated`, the run stops before the first test with a clear message |
| AC5 | Each linter rule in the table catches a deliberate violation added for the check, and passes once it is removed. The linter passes on all code |
| AC6 | A test that fails on the first try and passes on retry makes a CI-like run fail and is reported as flaky |
| AC7 | The pull request workflow passes on GitHub in under 10 minutes, uses no secrets, and keeps the Playwright report as an artifact |
| AC8 | A failing test makes the workflow fail, and its report is still kept |

AC3, AC4, AC5, AC6 and AC8 are checked with temporary changes, which are removed before the commit. AC7 and AC8 need the repository on GitHub, so they are checked only when the owner pushes it.
