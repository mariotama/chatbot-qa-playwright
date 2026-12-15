# Chatbox QA with Playwright

A test framework for an AI chatbot. The system under test is a small customer support bot for Larkfield, a fictional online shop. The bot is included in this repository.

The framework is being built in stages. Right now the chatbot application and the test foundation exist: the setup, the page object and a few smoke tests. The property tests, the live model and the reports come in later features. See the [project overview](docs/specs/000-overview.md) for the plan and [PROGRESS.md](docs/PROGRESS.md) for the current state.

## Requirements

Node.js 26.15.0 or later. No API key is needed.

## Install and start

```bash
npm ci
npm start
```

Then open <http://127.0.0.1:3000>. The server listens only on the local machine. `PORT` changes the port.

On Windows PowerShell, use `npm.cmd` instead of `npm`, because PowerShell blocks the `npm` script by default.

## Simulated and live mode

`CHAT_PROVIDER` chooses who answers, and it is fixed when the server starts:

| Mode | What answers | Status |
| --- | --- | --- |
| `simulated` (default) | A deterministic provider with no network. It can misbehave on request, so the checks can be proved to fail | Available |
| `live` | Google Gemini | Not built yet. The server refuses to start with it |

A simulated run validates the application and the checks. Only a live run says anything about a real model.

## Why only the page is compiled

Node.js runs the server's TypeScript directly, so the server needs no build step. The page runs in a browser, which cannot do that, so `npm start` compiles it into `dist/` first. `npm run typecheck` checks both.

## Run the tests

Install the browsers once, after `npm ci`:

```bash
npx playwright install
```

Then run everything:

```bash
npm test
```

The tests start the application by themselves, so do not start it first. They use port 3100, set `TEST_PORT` to change it, and always run in simulated mode. If something already uses that port, the run stops with a message instead of testing it. A server started with `npm start` on port 3000 does not get in the way.

On Windows PowerShell, use `npm.cmd` and `npx.cmd`.

| Command | What it runs |
| --- | --- |
| `npm test` | All tests: API, UI in Chromium, Firefox and WebKit, and the check examples |
| `npm run test:api` | API tests only |
| `npm run test:ui` | UI tests only |
| `npm run test:checks` | The check examples: hand-written answers that test the rules that read facts and refusals, without the server |
| `npm run lint` | The linter, which also enforces the rules of the [constitution](docs/constitution.md) for tests |

The tests report to the terminal and write an HTML report to `playwright-report/`. Open it with `npx playwright show-report`.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Installs the exact versions |
| `npm start` | Compiles the page, then starts the server |
| `npm run build` | Compiles the page only |
| `npm run typecheck` | Checks the types of the server and the page |
