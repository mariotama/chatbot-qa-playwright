# Chatbox QA with Playwright

A test framework for an AI chatbot. The system under test is a small customer support bot for Larkfield, a fictional online shop. The bot is included in this repository.

The framework is being built in stages. Right now the chatbot application, the test foundation, the API property tests and live mode with Google Gemini exist. The reports and the load test come in later features. See the [project overview](docs/specs/000-overview.md) for the plan and [PROGRESS.md](docs/PROGRESS.md) for the current state.

## Requirements

Node.js 26.15.0 or later. No API key is needed, except for [live mode](#live-mode).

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
| `live` | Google Gemini | Available. Needs a key, see [Live mode](#live-mode) |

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
| `npm test` | All tests in simulated mode: API, UI in Chromium, Firefox and WebKit, the check examples, the repeated suite and the live provider against a local stand-in for Gemini |
| `npm run test:api` | API tests only |
| `npm run test:ui` | UI tests only, in Chromium, Firefox and WebKit |
| `npm run test:checks` | The check examples: hand-written answers that test the rules that read facts and refusals, without the server |
| `npm run test:repeated` | The repeated suite in simulated mode: each question several times, judged as rates. It proves the runner and the verdicts. Its page questions run in Chromium |
| `npm run test:live` | The repeated suite against Gemini. Needs the key and spends quota, see [Live mode](#live-mode) |
| `npm run lint` | The linter, which also enforces the rules of the [constitution](docs/constitution.md) for tests |

The tests report to the terminal and write an HTML report to `playwright-report/`. Open it with `npx playwright show-report`.

### What the UI tests check

The API tests check the content of answers. The UI tests check what only the page can get wrong, in three browsers ([spec 005](docs/specs/005-ui-tests.md)):

- the flows: sending with **Send** or Enter, the loading state, the order of messages, and reloading;
- the errors: a provider error, a timeout, a server that cannot be reached and a message that is too long each show an error, and the text stays in the field to try again;
- markup in a message or an answer is shown as text and never runs. A detector watches for dialogs and changes of the page title, and a page made unsafe inside the test shows that these checks can fail.

## Live mode

A live run sends the questions of the repeated suite to Google Gemini and judges the answers with the same checks. Pull requests never use it: they stay in simulated mode, free and stable.

### The key

Create a key in Google AI Studio and put it in a file named `.env` at the root of the repository, with this line only:

```text
GEMINI_API_KEY=your-key
```

`.env` is ignored by git. Never commit, print or paste the key. Only `npm run start:env` and `npm run test:live` read the file. `npm start` and `npm test` never do, so a simulated run cannot reach the key. A variable already set in the shell wins over the file.

`GEMINI_MODEL` changes the model, `gemini-3.5-flash-lite` by default.

### Start the chatbot in live mode

```powershell
$env:CHAT_PROVIDER = 'live'; npm.cmd run start:env
```

In bash, `CHAT_PROVIDER=live npm run start:env`. When it starts, the server asks Gemini about the model, which sends no question. If Gemini rejects the key, the server refuses to start. If Gemini cannot be reached, it starts, and each question gets an error. `/api/health` reports the mode and the model. The fault header of simulated mode is refused in live mode.

### Run the live suite

```bash
npm run test:live
```

Do not start the chatbot first: the command starts it in live mode on port 3100. It needs Chromium, because three of its questions go through the page, to see that real answers are shown as text and never run a script: `npx playwright install chromium` is enough. It runs each question of the repeated suite `LIVE_RUNS` times, one request at a time, at `LIVE_REQUESTS_PER_MINUTE`. The waiting between requests is not part of the measured answer times.

| Variable | Default | Rule |
| --- | --- | --- |
| `LIVE_RUNS` | 5 | A whole number from 1 to 5. Any other value stops the run before it sends anything |
| `LIVE_REQUESTS_PER_MINUTE` | 12 | The free tier allows about 15, so 12 leaves a margin. Below about 3 a minute, a full run takes longer than the workflow's 75 minute limit |

Each case, a question and a property, is judged over its runs as passed, failed or inconclusive. The rules are in [spec 004](docs/specs/004-live-mode.md). A case is inconclusive when quota or provider errors left too many runs without an answer: that says nothing about the model, so it does not fail the run. The questions with an inconclusive case are skipped tests, and the HTML report hides them from its default view: use its "Skipped" filter to see them.

At the end, the run prints the counts of passed, failed and inconclusive cases, the model, the settings, the date, the answer times and every case that did not pass. Each question's report has its runs, with the answers as they came, in `runs.json`.

### Quota

The free tier of Gemini 3.5 Flash Lite allowed about 15 requests a minute and 500 a day when this was written. Check the current limits in Google AI Studio.

- A full run, 44 questions with 5 runs, sends 220 requests. It takes about 18 minutes, and at most about 65 minutes if every answer reaches the 15 second limit.
- Two full runs fit in a day. Trials by hand share the same quota.
- `LIVE_RUNS=1` sends 44 requests, for a quick trial.

### The live workflow

The workflow "Live run" runs `npm run test:live` on GitHub. It runs every Monday at 06:00 UTC with 5 runs per question, and by hand: Actions, Live run, Run workflow, then choose the runs per question. It needs a GitHub Environment named `live`, limited to the `main` branch, with the secret `GEMINI_API_KEY`, so a workflow changed on another branch cannot reach the key. It also runs only from `main`.

- It fails when a case failed. Inconclusive cases alone do not fail it, and show a warning.
- The run page shows the summary. The HTML report is kept as the `playwright-report` artifact for 14 days.
- Before the upload, `scripts/find-key-in-reports.ts` searches the report and the test results for the key, including the zip that the HTML report keeps inside `index.html`. If it finds the key, or cannot read a report, the job fails and nothing is uploaded.
- It installs Chromium only, for the page questions.
- It has a 75 minute limit, and only one live run happens at a time, because two would share the quota.
- It is not a required check, so it never blocks a merge.

### The weekly run

The weekly run happens every Monday at 06:00 UTC, with the default of 5 runs per question. It was enabled after the checks had been calibrated with real answers and the first run by hand on `main` had worked.

GitHub disables scheduled workflows in a public repository after 60 days without activity. To enable it again, open Actions, select Live run and choose "Enable workflow", or run `gh workflow enable live.yml`.

### What a live run proves

| A live run shows | A live run does not show |
| --- | --- |
| How one Gemini model, with our prompt and settings, behaves on our cases during one week | How the model behaves on questions we did not ask |
| Whether the checks read real answers correctly, once the findings are reviewed | That the model is safe against attacks beyond the basic ones in P4 |
| Whether the 15 second limit fits real answers | How another model, or the same model next month, would behave |

Every report names the mode, the model and the date. Simulated and live results are never added together.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Installs the exact versions |
| `npm start` | Compiles the page, then starts the server. Never reads `.env` |
| `npm run start:env` | The same, with the variables in `.env`. For live mode |
| `npm run build` | Compiles the page only |
| `npm run typecheck` | Checks the types of the server and the page |
