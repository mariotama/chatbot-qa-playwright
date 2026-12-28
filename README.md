# Chatbot QA with Playwright

A test framework for an AI customer support chatbot whose answers change every time.

[![Pull request](https://github.com/mariotama/chatbot-qa-playwright/actions/workflows/pull-request.yml/badge.svg)](https://github.com/mariotama/chatbot-qa-playwright/actions/workflows/pull-request.yml) · [Live results against Google Gemini →](https://mariotama.github.io/chatbot-qa-playwright/)

**[See the latest test results →](https://mariotama.github.io/chatbot-qa-playwright/)**

## The problem and the approach

A chatbot can say the same thing in different words each time, so tests that compare exact text fail when nothing is wrong, and loose tests pass while the bot invents a price. I test the properties every good answer must have instead: grounded facts, format, topic limits, resistance to injection, response time and unusual input. I also prove that each check notices when an answer lacks them.

The system under test is included: a small support bot for Larkfield, a fictional online shop, answering from a deterministic simulated provider or from Google Gemini.

## Screenshots

<p align="center">
  <img src="docs/images/chat.png" alt="The Larkfield support chat: the trail mug costs €14.50, and a question about the World Cup is refused" width="640"><br>
  <em>The chat page with a correct answer and a refusal, from the simulated provider, not Gemini.</em>
</p>

<p align="center">
  <img src="docs/images/landing.png" alt="The results landing page: the live block with the status of the last live run, its passed, failed, inconclusive and not run cases, and the tests to look at" width="640"><br>
  <em>The live results on the landing page of the results site.</em>
</p>

<p align="center">
  <img src="docs/images/report.png" alt="The Allure overview of the live run of 2026-12-21, with 5 runs per question" width="640"><br>
  <em>The Allure report of a live run against Gemini, on 2026-12-21. Questions with an inconclusive case are listed as skipped, which is why its percentage reads 100% while the landing page says "Incomplete".</em>
</p>

## At a glance

| Simulated, on every pull request | Live, every week while the project is maintained |
| --- | --- |
| 6 properties checked, each proved able to fail | 44 questions, 5 runs each |
| More than 450 tests, each UI test counted once per browser | One Gemini model, judged as passed, failed or inconclusive |
| Chromium, Firefox and WebKit | |
| Load test: 874,510 requests in one minute, none failed (GitHub run of 2026-12-17), measuring the Express app and the simulated provider only | |

## Architecture

```mermaid
flowchart LR
  subgraph Tests
    UI[UI tests<br>3 browsers]
    API[API tests]
    REP[Repeated suite]
  end
  UI --> PAGE[Chat page]
  PAGE --> SERVER[Express server]
  API --> SERVER
  REP --> SERVER
  SERVER --> IFACE{Provider}
  IFACE --> SIM[Simulated provider<br>faults on request]
  IFACE --> GEM[Google Gemini<br>live runs only]
```

```mermaid
flowchart LR
  PR[Pull request or push to main] --> CHECKS[Pull request checks<br>simulated mode]
  PUSH[Push to main] --> LOAD[Load test<br>k6]
  WEEK[Every Wednesday] --> LIVE[Live run<br>Gemini]
  LIVE --> KEY[Key search<br>in every report]
  CHECKS -->|push to main| PUB[Publish report]
  KEY --> PUB
  PUB --> PAGES[GitHub Pages]
```

## Decisions

1. I check properties, not exact text, because a model says the same thing in different words. ([constitution, principle 3](docs/constitution.md#testing-ai-behaviour))
2. Every check is proved able to fail: a test asks the simulated provider for a fault with a header, or makes the page unsafe inside the test, so parallel tests cannot affect each other. ([principle 5](docs/constitution.md#testing-ai-behaviour), [decision of 2026-12-15](docs/PROGRESS.md#decisions))
3. A live case can be inconclusive, because a quota or provider error says nothing about the model. ([decision of 2026-12-15](docs/PROGRESS.md#decisions))
4. Rules judge the answers, not a second model: cheap, explainable and deterministic. ([decision of 2026-12-15](docs/PROGRESS.md#decisions))
5. Zero tolerance for an invented fact, a revealed prompt, a changed role or a script that ran; the rest may fail once in 5 runs. ([spec 000, results in live mode](docs/specs/000-overview.md#results-in-live-mode))
6. Pull requests run in simulated mode, free and stable; live runs never block a merge. ([principles 17 and 18](docs/constitution.md#continuous-integration))
7. The API key is searched for in every report before anything is uploaded. ([decision of 2026-12-16](docs/PROGRESS.md#decisions))

## Quick start

```bash
npm ci
npx playwright install
npm test
```

On Windows PowerShell, use `npm.cmd` and `npx.cmd`. Live mode, the reports, the load test and every command are in the [guide](docs/guide.md).

## Where to look in the code

| Path | What it shows |
| --- | --- |
| [`tests/support/checks/`](tests/support/checks/) | The property checks and their reading rules |
| [`app/server/providers/simulated-faults.ts`](app/server/providers/simulated-faults.ts) | The faults that prove each check can fail |
| [`tests/support/chat-page.ts`](tests/support/chat-page.ts) | The page object |
| [`tests/api/`](tests/api/), [`tests/ui/`](tests/ui/) | The API and UI tests |
| [`tests/repeated/`](tests/repeated/) and [`tests/support/verdict.ts`](tests/support/verdict.ts) | The repeated runs and the live verdicts |
| [`.github/workflows/`](.github/workflows/) | CI, the live run, the load test and publishing |
| [`scripts/find-key-in-reports.ts`](scripts/find-key-in-reports.ts) | The key search before upload |

## How the project was built

Every feature followed the same cycle: a spec, the owner's approval, a technical plan, small tasks with one commit each, and a review. The rules that every spec follows are in the [constitution](docs/constitution.md), and [PROGRESS.md](docs/PROGRESS.md) is the project log.

I set the scope, made the decisions above, and approved every spec, plan and task before any code was written. Claude Code drafted the documents and wrote the code, one approved task at a time, while a second Claude session reviewed the specs, plans and work at agreed stops.

| Feature | Spec | Plan | Tasks |
| --- | --- | --- | --- |
| Overview | [000](docs/specs/000-overview.md) | | |
| Chatbot application | [001](docs/specs/001-chatbot-app.md) | [001](docs/plans/001.md) | [001](docs/tasks/001.md) |
| Test foundation and CI | [002](docs/specs/002-test-foundation.md) | [002](docs/plans/002.md) | [002](docs/tasks/002.md) |
| API property tests | [003](docs/specs/003-api-property-tests.md) | [003](docs/plans/003.md) | [003](docs/tasks/003.md) |
| Live mode | [004](docs/specs/004-live-mode.md) | [004](docs/plans/004.md) | [004](docs/tasks/004.md) |
| UI tests | [005](docs/specs/005-ui-tests.md) | [005](docs/plans/005.md) | [005](docs/tasks/005.md) |
| Reporting | [006](docs/specs/006-reporting.md) | [006](docs/plans/006.md) | [006](docs/tasks/006.md) |
| Load test | [007](docs/specs/007-load-test.md) | [007](docs/plans/007.md) | [007](docs/tasks/007.md) |
| Landing page design | [008](docs/specs/008-landing-page.md) | [008](docs/plans/008.md) | [008](docs/tasks/008.md) |
| Local server hardening | [009](docs/specs/009-local-server-hardening.md) | [009](docs/plans/009.md) | [009](docs/tasks/009.md) |
| Security policy | [010](docs/specs/010-security-policy.md) | [010](docs/plans/010.md) | [010](docs/tasks/010.md) |
| Portfolio presentation | [011](docs/specs/011-portfolio-presentation.md) | [011](docs/plans/011.md) | [011](docs/tasks/011.md) |
| Errors of our own in live runs | [012](docs/specs/012-live-run-errors.md) | [012](docs/plans/012.md) | [012](docs/tasks/012.md) |

## Author

Mario Tamarit — QA Automation Engineer · [LinkedIn](https://www.linkedin.com/in/mario-tamarit-iborra-b53345286/) · [GitHub](https://github.com/mariotama)

## Security and licence

To report a security problem, follow [SECURITY.md](SECURITY.md): report it privately, not in a public issue. The code is under the [MIT licence](LICENSE).
