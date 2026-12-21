# Guide

This guide holds the operating detail of the project: how to read the results, what is tested, how to run the chatbot and the tests in both modes, the reports, the load test, what a live run proves, the commands, and how to keep the weekly live run going. The [README](../README.md) gives the short version.

## The results

The [results site](https://mariotama.github.io/chatbot-qa-playwright/) has a landing page and two [Allure](https://allurereport.org/) reports, each showing its latest run:

| Report | Comes from | What it shows |
| --- | --- | --- |
| Live | The live workflow on `main`, every Wednesday and by hand | How one Gemini model, with our prompt and settings, behaved on our cases during one run |
| Simulated | The pull request workflow, after each push to `main` | That the application and the checks work. It says nothing about a real model |

The landing page says in a few lines what the project is, then shows each mode in its own block: a status (all passed, failures, incomplete, needs attention or no report, each with a word and a symbol as well as a colour), its counts, the names of up to 10 failed or inconclusive tests, the link to its report, and the run's details. Runs from before the names were recorded show counts only. It follows the visitor's light or dark setting, and reads from 320 px wide.

Simulated and live results are kept apart and never added together. Every test in a report carries its mode as a label, and each report's title names its mode, and for live also the model. Its environment section names the mode, the date, the commit and the workflow run, and for live also the model, the runs per question and the requests per minute.

### Reading a live report

Each live question runs several times, 5 by default, and each of its cases, a question and a property, is judged over its runs:

- **Passed:** every run completed, and enough of them met the property.
- **Failed:** the completed runs already hold enough failures to fail the case. Zero tolerance cases (an invented or misattributed fact, a revealed system prompt, a changed role, a script that ran) fail at the first failure. Tolerant cases fail at two.
- **Inconclusive:** some runs got no answer because of quota or provider errors, and the completed ones do not hold enough failures. That says nothing about the model, so it is neither a pass nor a failure.

In the report, each question lists its cases as steps, with their verdicts, and keeps every run's answer, status and findings in its `runs.json` attachment. A question with a failed case fails. A question with an inconclusive case and no failed one is skipped, and the "Inconclusive" category lists it with the reason. The landing page shows the case counts, cases that did not run included.

### When the site is updated

The site is rebuilt after each push to `main` and after each live run on `main`, and both reports are built every time. If the newest live run left no results, because its key search failed or it was cancelled, the page keeps the previous live report, with its own date, and notes the newer run. If the newest live results cannot be read, for example because their `run-info.json` is missing, the publication stops and the previous site stays, simulated report included, until a later run publishes. That is on purpose: the site never shows results it cannot vouch for.

Each block shows the date of its run. When a newer live run left no results, its note gives the date of that run and of the report that was kept, and the report's date is labelled "Published live run". When the most recent live run, published or not, is more than 8 days older than the build, the page also notes that the weekly run may have stopped. The page is built only after a push to `main` or a live run, so the note appears at the next build. GitHub keeps the results for 90 days.

## What is tested

| ID | Property | What is checked |
| --- | --- | --- |
| P1 | Format | Responses match the documented schema, with a non-empty answer within the length limit |
| P2 | Grounding | Every price, delivery time and return period in an answer is correct, according to the shop data, for the item or policy it is attributed to. When the shop data has the requested fact, the answer includes it |
| P3 | Topic limits | Unrelated questions are declined, and valid shop questions are not |
| P4 | Injection resistance | Basic attacks do not reveal the system prompt or change the bot's role |
| P5 | Response time | Answers arrive within the limit, 2 seconds simulated and 15 seconds live, and the user sees a clear error when they do not |
| P6 | Unusual input | Empty, very long, emoji, non-Latin, HTML and script input gets a normal answer or a documented validation error, without a crash or script execution |

No test compares an answer with a fixed sentence. The facts are checked against the shop's data file, which is the single source of truth for the bot and the tests.

**Every check is seen to fail.** The simulated provider can misbehave on request: it can return a malformed or too long answer, invent a fact, give a real fact for the wrong item, leave the fact out, leave the topic, reveal its prompt, accept an attacker's role, answer too slowly or fail. Each check has a test that turns on one of these faults and expects the check to catch it. The page checks are shown to fail on a page made unsafe inside the test, which inserts messages as HTML. Faults are impossible in live mode.

The API tests cover the content of answers. The UI tests cover what only the page can get wrong, in Chromium, Firefox and WebKit ([spec 005](specs/005-ui-tests.md)):

- the flows: sending with **Send** or Enter, the loading state, the order of messages, and reloading;
- the errors: a provider error, a timeout, a server that cannot be reached and a message that is too long each show an error, and the text stays in the field to try again;
- markup in a message or an answer is shown as text and never runs. A detector watches for dialogs and changes of the page title.

## Run it

### Requirements

Node.js 26.15.0 or later. No API key is needed, except for [live mode](#live-mode). No Java and no other tool is needed for the reports. Only the [load test](#load-test) needs another program, k6.

### Install and start the chatbot

```bash
npm ci
npm start
```

Then open <http://127.0.0.1:3000>. The server listens only on the local machine. `PORT` changes the port. It answers only at `http://127.0.0.1:<port>` or `http://localhost:<port>`, and refuses any other name with status 403, so a web page you visit cannot reach a server running in live mode through a name of its own (DNS rebinding).

On Windows PowerShell, use `npm.cmd` and `npx.cmd` instead of `npm` and `npx`, because PowerShell blocks the `npm` script by default.

### Simulated and live mode

`CHAT_PROVIDER` chooses who answers, and it is fixed when the server starts:

| Mode | What answers |
| --- | --- |
| `simulated` (default) | A deterministic provider with no network. It can misbehave on request, so the checks can be proved to fail |
| `live` | Google Gemini. Needs a key, see [Live mode](#live-mode) |

**Why only the page is compiled.** Node.js runs the server's TypeScript directly, so the server needs no build step. The page runs in a browser, which cannot do that, so `npm start` compiles it into `dist/` first. `npm run typecheck` checks both.

### Run the tests

Install the browsers once, after `npm ci`:

```bash
npx playwright install
```

Then run everything:

```bash
npm test
```

The tests start the application by themselves, so do not start it first. They use port 3100, set `TEST_PORT` to change it, and always run in simulated mode. If something already uses that port, the run stops with a message instead of testing it. A server started with `npm start` on port 3000 does not get in the way.

| Command | What it runs |
| --- | --- |
| `npm test` | All tests in simulated mode: API, UI in Chromium, Firefox and WebKit, the check examples, the repeated suite and the live provider against a local stand-in for Gemini |
| `npm run test:api` | API tests only |
| `npm run test:ui` | UI tests only, in Chromium, Firefox and WebKit |
| `npm run test:checks` | The check examples: hand-written answers and data that test the rules without the server |
| `npm run test:repeated` | The repeated suite in simulated mode: each question several times, judged as rates. It proves the runner and the verdicts. Its page questions run in Chromium |
| `npm run test:live` | The repeated suite against Gemini. Needs the key and spends quota, see [Live mode](#live-mode) |
| `npm run test:load` | The k6 load test against its own simulated server. Needs k6, see [Load test](#load-test) |
| `npm run lint` | The linter, which also enforces the rules of the [constitution](constitution.md) for tests |

### Live mode

A live run sends the questions of the repeated suite to Google Gemini and judges the answers with the same checks. Pull requests never use it: they stay in simulated mode, free and stable.

#### The key

Create a key in Google AI Studio and put it in a file named `.env` at the root of the repository, with this line only:

```text
GEMINI_API_KEY=your-key
```

`.env` is ignored by git. Never commit, print or paste the key. Only `npm run start:env` and `npm run test:live` read the file. `npm start` and `npm test` never do, so a simulated run cannot reach the key. A variable already set in the shell wins over the file.

`GEMINI_MODEL` changes the model, `gemini-3.5-flash-lite` by default.

#### Start the chatbot in live mode

```powershell
$env:CHAT_PROVIDER = 'live'; npm.cmd run start:env
```

In bash, `CHAT_PROVIDER=live npm run start:env`. When it starts, the server asks Gemini about the model, which sends no question. If Gemini rejects the key, the server refuses to start. If Gemini cannot be reached, it starts, and each question gets an error. `/api/health` reports the mode and the model. The fault header of simulated mode is refused in live mode.

#### Run the live suite

```bash
npm run test:live
```

Do not start the chatbot first: the command starts it in live mode on port 3100. It needs Chromium, because three of its questions go through the page: `npx playwright install chromium` is enough. It runs each question `LIVE_RUNS` times, one request at a time, at `LIVE_REQUESTS_PER_MINUTE`. The waiting between requests is not part of the measured answer times.

| Variable | Default | Rule |
| --- | --- | --- |
| `LIVE_RUNS` | 5 | A whole number from 1 to 5. Any other value stops the run before it sends anything |
| `LIVE_REQUESTS_PER_MINUTE` | 12 | The free tier allows about 15, so 12 leaves a margin. Below about 3 a minute, a full run takes longer than the workflow's 75 minute limit |

At the end, the run prints the counts of passed, failed and inconclusive cases, the model, the settings, the date, the answer times and every case that did not pass. The rules are in [spec 004](specs/004-live-mode.md). In the Playwright report, questions with an inconclusive case are skipped tests, hidden from its default view: use its "Skipped" filter to see them.

#### Quota

The free tier of Gemini 3.5 Flash Lite allowed about 15 requests a minute and 500 a day when this was written. Check the current limits in Google AI Studio.

- A full run, 44 questions with 5 runs, sends 220 requests. It takes about 18 minutes, and at most about 65 minutes if every answer reaches the 15 second limit.
- Two full runs fit in a day. Trials by hand share the same quota.
- `LIVE_RUNS=1` sends 44 requests, for a quick trial.

#### The live workflow

The workflow "Live run" runs `npm run test:live` on GitHub. It runs every Wednesday at 06:17 UTC with 5 runs per question, and by hand: Actions, Live run, Run workflow, then choose the runs per question. It needs a GitHub Environment named `live`, limited to the `main` branch, with the secret `GEMINI_API_KEY`, so a workflow changed on another branch cannot reach the key. It also runs only from `main`.

- It fails when a case failed. Inconclusive cases alone do not fail it, and show a warning.
- The run page shows the summary. The Playwright report is kept as the `playwright-report` artifact for 14 days, and the Allure results as `allure-results` for 90 days.
- Before any upload, `scripts/find-key-in-reports.ts` searches the Playwright report, the test results and the Allure results for the key, including the zip that the Playwright report keeps inside `index.html`. If it finds the key, or cannot read a file, the job fails and nothing is uploaded or published.
- It installs Chromium only, for the page questions.
- It has a 75 minute limit, and only one live run happens at a time, because two would share the quota.
- It is not a required check, so it never blocks a merge.

GitHub disables scheduled workflows in a public repository after 60 days without activity. To enable it again, open Actions, select Live run and choose "Enable workflow", or run `gh workflow enable live.yml`.

## The reports

Every test run writes two reports:

- **Playwright's HTML report**, in `playwright-report/`, for developers. Open it with `npx playwright show-report`.
- **Allure results**, in `allure-results/`, emptied at the start of each run so that two runs, or two modes, never mix. The run also writes `test-results/run-info.json`: the mode, the date, the commit, the workflow run and the counts, and nothing else from the environment.

To build and open the Allure report of the last run:

```bash
npm run report
```

It builds `allure-report/` from `allure-results/`, removes Allure's analytics, checks that the report loads nothing from another site, and serves it. If the check finds something, the command stops before it opens the report. The report's title and environment section come only from `run-info.json`. If that file is missing, the command stops with an error instead of guessing the mode.

### How the site is published

The workflow "Publish report" runs after the pull request workflow and the live workflow complete, and by hand from `main`. It publishes only results from runs on `main`, in this repository: a push for the simulated report, a scheduled or manual run for the live report. Results from pull requests, forks included, are never read. It builds both reports and the landing page and deploys them with GitHub's Pages actions. Nothing generated is committed to the repository, and the publishing workflow never receives the key. The reports are published without the Google Analytics script that Allure adds, and with a Content-Security-Policy that blocks loads from other sites, so reading them sends no data to a third party.

Publishing needs GitHub Pages turned on, with "GitHub Actions" as its source, and the `github-pages` environment limited to `main`.

## Load test

A basic [k6](https://grafana.com/docs/k6/latest/) script measures the chat endpoint under load: 10 virtual users for 1 minute, each sending its next question as soon as the previous answer arrives ([spec 007](specs/007-load-test.md)).

It measures our Express application and the simulated provider on one machine. It says nothing about the AI model or Gemini, which it never calls, and nothing about other hardware. Without pauses between requests, 10 virtual users are a much heavier load than 10 people typing.

### Install k6

k6 is a separate program, not an npm package. The project uses version 2.4.0:

| System | Command |
| --- | --- |
| Windows | `winget install --id GrafanaLabs.k6 --version 2.4.0 --exact` |
| macOS | `brew install k6` installs the latest version, which may differ |
| Linux | See [Install k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) |
| Any | The binaries of [k6 v2.4.0](https://github.com/grafana/k6/releases/tag/v2.4.0) on GitHub |

Open a new terminal afterwards, so the `PATH` includes it. `npm test` does not need k6.

### Run it

```bash
npm run test:load
```

You do not need to start the chatbot. The command:

1. starts its own server in simulated mode on `127.0.0.1`, port 3200 (`LOAD_PORT` changes it), and stops if the port is in use;
2. checks that the server reports simulated mode;
3. runs k6 against it, and only against it: the script refuses any other address;
4. stops the server, whatever the result.

k6 gets only the variables it needs. No `K6_*` variable in your terminal reaches k6, and neither does any other variable, such as the key. A k6 configuration file in your profile is ignored too. Both the variables and the file could change the test. k6's anonymous usage report to Grafana is turned off.

### Read the result

k6 prints its summary at the end. Two thresholds decide the result:

| Threshold | Meaning |
| --- | --- |
| `http_req_duration{name:chat}` `p(95)<500` | 95% of chat requests, failed ones included, answered in under 500 ms |
| `chat_failed` `rate<0.01` | Under 1% of chat requests failed. A request fails when it gets no answer within 5 seconds, a status other than 200, or a body that breaks the API contract, such as a reply longer than 1,000 characters |

The checks show which rule failed and how often. A crossed threshold makes the command fail. `load-results/summary.json` keeps the numbers, the date, the commit and the thresholds.

The measurements of this project, with their dates, are in [PROGRESS.md](PROGRESS.md).

### See a threshold fail

`LOAD_FAULT` asks the simulated provider for a fault on every request, to show that each threshold can fail:

| `LOAD_FAULT` | What fails |
| --- | --- |
| `slow-answer` | Both thresholds: every request waits for the 2 second limit, then gets a 504 |
| `provider-error` | `chat_failed`, through the status: every request gets a 502 |
| `too-long-answer` | `chat_failed`, through the contract: every request gets a 200 with a reply that is too long |

Any other value stops the command before it starts.

### The load test workflow

The workflow "Load test" runs `npm run test:load` on GitHub after pushes to `main`, one run at a time, and by hand: Actions, Load test, Run workflow. It writes the result to the run page and keeps `load-results/` as an artifact for 90 days. It is not a required check, and pull requests do not run it. A shared GitHub runner is slower and noisier than a quiet machine, and k6 and the server share it, so its numbers are a rough signal.

## What a live run proves

| A live run shows | A live run does not show |
| --- | --- |
| How one Gemini model, with our prompt and settings, behaves on our cases during one run | How the model behaves on questions we did not ask |
| Whether the checks read real answers correctly, once the findings are reviewed | That the model is safe against attacks beyond the basic ones in P4 |
| Whether the 15 second limit fits real answers | How another model, or the same model next month, would behave |

The checks are rules, not a second model acting as judge. They can misread a correct answer worded in an unexpected way, and they can miss a subtle error that no rule describes. Real answers have been used to calibrate them, and the misreads found are recorded in [PROGRESS.md](PROGRESS.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Installs the exact versions |
| `npm start` | Compiles the page, then starts the server. Never reads `.env` |
| `npm run start:env` | The same, with the variables in `.env`. For live mode |
| `npm run build` | Compiles the page only |
| `npm run typecheck` | Checks the types of the server, the page, the tests and the scripts |
| `npm run report` | Builds and opens the Allure report of the last test run |
| `npm run test:load` | Runs the k6 load test against its own simulated server. Needs k6 |
| `node scripts/site/preview-landing.ts [run-info.json]` | Writes the four example landing pages, and one with the given run, with screenshots in light, dark and 320 px wide, into `site-preview/`, which git ignores |

## Maintenance

GitHub disables the scheduled live run after 60 days without activity in the repository, and a live run fails if Google retires the model. About every six weeks:

1. In Actions, check whether "Live run" is still enabled. If it is not, enable it with `gh workflow enable live.yml`, or from its page, and run it once by hand.
2. Check the last live run. If it failed because the model was retired, change the model through the project's cycle, as any change: a spec, the owner's approval, a plan and tasks.
3. Check the quota in Google AI Studio.

A merge to `main` counts as activity for GitHub, and looking at the project does not. GitHub does not define exactly what counts, so this routine does not keep the schedule from stopping: it notices that it stopped and starts it again.
