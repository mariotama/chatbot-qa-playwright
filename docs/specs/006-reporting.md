# 006: Reporting

**Status:** Approved on 2026-12-17. Amended on 2026-12-17 by the owner: no third-party scripts, with a Content-Security-Policy
**Depends on:** [000: Project overview](000-overview.md), [002: Test foundation and CI](002-test-foundation.md), [004: Live mode](004-live-mode.md), [005: UI tests](005-ui-tests.md)

## Goal

Publish the test results where anyone can read them without cloning the repository: an Allure report on GitHub Pages, linked from the README, that always says whether its results are simulated or live (AC11 of spec 000). Rewrite the README for readers who have never seen the project, so that they can understand it, run it and read its reports (AC1 of spec 000).

A published simulated report shows that the application and the checks work. It says nothing about a real model. A published live report shows how one model behaved on our cases during one run (principle 6). The site and the reports keep the two apart, and never add them together.

## What is published

The site has three pages:

| Page | Built from | Updated |
| --- | --- | --- |
| A landing page | The two reports below | Each time either report changes |
| The simulated report | The results of `npm test` in the pull request workflow, on a push to `main` | After each push to `main` |
| The live report | The results of the live workflow on `main` | After each live run, weekly or by hand |

Results from pull requests are never published. They may come from forks, and the pull request workflow keeps its permissions and its lack of secrets (principle 17).

Each report shows one run, the latest. A report is replaced only by a newer run of the same mode, so publishing one mode never removes or changes the other.

### The landing page

For each mode, it shows:

- the mode, named in words, with one sentence on what that mode proves and what it does not;
- the date and time of the run, the commit and a link to the workflow run;
- the counts: tests passed, failed, flaky and skipped for the simulated report, and cases passed, failed, inconclusive and not run for the live report, with the model, the runs per question and the requests per minute;
- a link to the report.

The date of the last live run is shown first, so that old live results are noticed (spec 000, risk of a disabled weekly run). If a report has never been published, or its results have expired, the page says so instead of showing a link.

If the latest live run on `main` left no results to publish, because its key search failed or it was cancelled, the page keeps the previous live report. It shows that report's own date, and a note that a newer run, with its date and a link, was not published. The page never looks fresher than its results.

### The reports

| Rule | Reason |
| --- | --- |
| Every test in a report carries the mode as a label, and the report's title names the mode | A test opened on its own still says which mode it ran in |
| The report's environment section names the mode, the date, the commit and the workflow run, and for live the model, the runs per question and the requests per minute. It lists these named fields only, never the process environment | Principle 13. A reporter that copies environment variables could copy the key |
| In the live report, each question lists its cases, each with its property and verdict, and keeps the `runs.json` attachment with every run's answer, status and findings | The verdicts are the result of a live run (spec 004). A reader can check each one against the answers |
| An inconclusive case is shown as inconclusive, apart from passed and failed, with the reason that runs did not complete | Spec 000: inconclusive is neither a pass nor a failure. The Playwright report shows these questions as skipped, which hides the reason |
| A failed live run is published too | A failure is a result. The live workflow already reports it without blocking a merge (principle 18) |
| The live run writes its summary, the same counts of passed, failed, inconclusive and not run cases that it prints, to a file kept with its Allure results. The landing page reads the live counts from that file, never from Allure | Allure counts tests, and a live test is a question with several cases (148 cases in 44 questions). Only the summary counts cases, and one run must not have two results |
| A question takes the status its test already has: failed if any of its cases failed, even if others are inconclusive; skipped, shown as inconclusive, if none failed and at least one is inconclusive; passed otherwise. Its case list still shows every verdict | The status follows the test of 004, so Allure and Playwright agree. A failed case outweighs an inconclusive one, as in the verdicts of spec 000 |
| Cases that did not run, for example after the time limit, are counted in the summary file and shown on the landing page | A run cut short must not look complete |
| Traces and screenshots that Playwright keeps are kept in the report | They help a reader understand a failure. The tests use only synthetic data (principle 15) |

## The key

Live results contain answers from Gemini, and are published to the world. The rules of 004 for the key apply to everything this spec adds:

- The live workflow searches the Allure results for the key, with the search of 004, before it uploads them. If the search finds the key, or cannot read a file, nothing from that run is uploaded or published.
- If a format that Allure writes or builds hides content from the search, for example data embedded in a single HTML file, the plan either extends the search to read it or chooses a format the search can read. Each new form the search reads is shown to find a planted fake value (principle 5).
- The workflow that publishes the site never receives the key. It runs outside the `live` environment.

## How the site is built

| Rule | Reason |
| --- | --- |
| One publishing workflow builds the whole site and deploys it with GitHub's own Pages actions, pinned by commit hash like the other actions | A Pages deployment replaces the whole site, so both reports must be built together to keep each other |
| It takes the latest results of each mode from the artifacts of their workflow runs in this repository, on the branch `main`: for the simulated report, a run of the pull request workflow whose event is a push; for the live report, a run of the live workflow whose event is a schedule or a manual dispatch. It never reads the artifacts of a run whose event is a pull request, whatever its branch, and never those of a run from a fork | If it is started when another workflow completes, it is also started by pull request runs, forks included, and it runs with permission to deploy. Reading their artifacts would let a pull request publish to the site |
| The generated site is never committed to the repository | Nothing generated, and nothing that could hold the key, enters the git history (principle 13). The secret scan of the history stays meaningful |
| Only one publication runs at a time, and a newer one waits for the older | Two deployments at once could publish a site with one report missing |
| The pull request workflow and the live workflow gain no permission to write to Pages. Only the publishing workflow has it | Each workflow keeps the smallest set of permissions |
| The Allure results that feed the site are kept as artifacts for 90 days, the most GitHub allows for a public repository | A live report survives a paused weekly run for that long. After it, the landing page says that no live report is available |
| Building the report locally needs only Node.js, with no Java and no other tool | AC1 of spec 000: Node.js is the only requirement |

The Allure reporter for Playwright and the Allure command line become development dependencies. The plan chooses their versions. The command line of Allure 2 needs Java, and that of Allure 3 runs on Node.js, so the rule above points to Allure 3. Its report format then decides what the key search must read (see "The key").

## Amendment: no third-party scripts

*Approved by the owner on 2026-12-17, after the first publication.*

**Why.** The awesome report of Allure 3 adds Google's analytics script to every report's `index.html`, under Allure's own tracking id. Each visitor's browser then sends its address, its user agent and the page's address to Google, and the analytics may set cookies. In `@allurereport/plugin-awesome` 3.34.1 it is always on: the `ALLURE_NO_ANALYTICS` switch that the classic and allure2 plugins respect has no effect on it. It is the only resource the published reports load from another site, and the report's own code does not depend on it. Nothing in this spec had considered it. The owner chose to keep the awesome report and remove the script.

| Rule | Reason |
| --- | --- |
| The site loads nothing from another site on its own: no script, style sheet, font, image, frame or other resource whose address is on another host, the landing page and both reports included | The site is public. A visitor's data must not go to a third party, and the site must not run code it does not serve itself |
| Actions that a reader starts are allowed: links that a reader follows, such as those to GitHub and Allure's site, and the report's trace viewer button, which opens `trace.playwright.dev` and hands it that test's trace. Traces exist only for simulated tests that failed once (`retain-on-first-failure`), and live runs keep none. A trace holds the test's page and requests, never the key | Nothing leaves the visitor's browser until the visitor chooses it, as with any link |
| After each `allure generate`, the analytics block is removed from the report's `index.html`, both when the site is built and when `npm run report` builds a local report | A local report is opened in the owner's own browser, and the rule costs the same there |
| Before the site is deployed, its files are checked. **HTML:** the `src` or `href` of `script`, `link` (style sheet, preload, icon and similar), `img`, `iframe`, `frame`, `source`, `video`, `audio`, `embed` and `object` elements must not be an absolute or protocol-relative address on another host. **CSS:** no `url()` or `@import` on another host. **JavaScript:** no analytics marker by name: `googletagmanager`, `google-analytics` or `gtag(`. Addresses inside minified JavaScript are not judged, because they include XML namespaces, links and the trace viewer, which load nothing on their own. If anything is found, the publication stops, and the previous site stays. The local command stops in the same way, before it opens the report | A newer Allure may change its template, so that the removal no longer matches. The check fails closed instead of publishing the script again. The JavaScript rule is narrow on purpose: a check of every address in a minified bundle would fail on harmless text or become an arbitrary list of exceptions. The browser check of AC10 is the runtime proof |
| The check is shown to fail on a report built without the removal (principle 5) | A check that cannot fail proves nothing |
| Each report's `index.html` gets a Content-Security-Policy `meta` tag, before any script, that allows loads only from the site itself (`'self'`), plus `data:` and `blob:` where the report needs them. Scripts and styles also allow `'unsafe-inline'`, because the report uses inline ones. The site build and `npm run report` add it in the same step as the removal. The landing page gets one too, stricter because it has no script: only `'self'`, and inline styles | Defence in depth: the browser blocks an external load even if the removal stops matching or a load hides where the check does not look. With `'unsafe-inline'` it does not protect against code injected into the page itself, which is not the risk here. It does not stop a reader from following a link or opening the trace viewer, which are navigations, not loads |
| The README says, in one sentence, that the reports are published without Allure's analytics, and why | Readers who run the project should know what the command changes |

The version of Allure does not change, and no dependency is added. `npm run report` becomes a script that generates the report, removes the block, runs the check and then opens it. The plan names it, and "Commands" below is updated. Plan 006 and the task list for 006 get matching amendments.

**Content-Security-Policy (owner, 2026-12-17).** Proposed first as an open question and left out, then chosen by the owner after weighing it: it is cheap, and it stops an external load in the visitor's browser even if a newer Allure template adds one that the check of the files does not see.

**Acceptance criteria of the amendment**

| ID | Criterion |
| --- | --- |
| AC9 | The site build and `npm run report` remove the analytics block from every report they build and add the Content-Security-Policy. The check finds the script in a report built without the removal, and finds nothing after it |
| AC10 | After the next publication on `main`, a browser that opens the landing page and both reports, and in each report a test's detail view, makes no request to another host, reports no Content-Security-Policy violation in the console, and shows that test's steps and its `runs.json` attachment (live) or its steps (simulated). Checked once with Playwright, recording every request and console message the pages make, and recorded in the task list. The same check runs locally on a report built by `npm run report` before the merge. It is not a test of the suite, which must not depend on the network or the public site. The report is an application that loads more as the reader moves through it, so the overview alone is not enough |
| AC11 | `npm test`, the type check and the linter pass, and the publication workflow keeps its permissions |

AC10 needs a publication on `main`, so it is checked after the merge.

## Owner setup

Before the first publication, the owner turns on GitHub Pages for the repository with "GitHub Actions" as its source, and checks that the `github-pages` environment that GitHub creates allows deployments from `main` only.

## The final README

The README is rewritten for a reader who has never seen the project. It keeps every instruction it has now, and is reorganised so that the first screen answers what the project is, what it shows and where the results are:

1. What the project is: a test framework for an AI chatbot, and the shop bot it tests.
2. The results: a link to the published site, and how to read it, including the difference between simulated and live results and what an inconclusive case is.
3. What is tested: the properties P1 to P6, in one short table, and how each check is shown to fail.
4. How to run it: requirements, install, the simulated suite, then live mode with its key, quota and workflow.
5. How the reports are built and published, and how to build the Allure report locally.
6. What a live run proves and does not prove, and the known limits of rule-based checks (spec 000).
7. How the project was built: specs, plans and tasks in `docs/`, with links.

Feature 007, the load test, adds its own section later.

## Commands

| Command | What it does |
| --- | --- |
| `npm test`, `npm run test:live` | As before, and they also write Allure results |
| `npm run report` | Builds the Allure report from the last run's results and opens it. It needs only Node.js. Since the amendment "No third-party scripts", it also removes the analytics block and checks the report before it opens it |

## Changes to earlier specs

| Spec | Change |
| --- | --- |
| 002 | On a push to `main`, the pull request workflow also keeps the Allure results as an artifact, for 90 days. On a pull request it does not upload them, because they are never published and the Playwright report already serves the review. Its permissions and its lack of secrets do not change. The Playwright report stays as it is |
| 004 | The live workflow also searches and uploads the Allure results, for 90 days. Its other rules do not change |

The owner's approval of this spec approves these changes. Specs 002 and 004 keep their text, and each gets a short note pointing here.

## Owner's decisions

The owner answered the open questions on 2026-12-17, each as proposed:

1. **How the site is built.** Proposed: one publishing workflow and GitHub's Pages actions, with nothing generated committed, as above. The alternative is a `gh-pages` branch where each workflow commits its own report. It is simpler to keep old reports, but every report would enter the git history, and the workflows would need permission to push.
2. **History across runs.** Proposed: none in 006. Each report shows the latest run, and older runs stay in the Actions tab for as long as GitHub keeps them. Allure can show a trend across runs, but it needs the history of earlier runs carried from one publication to the next.
3. **Retention.** Proposed: 90 days for the Allure results of both workflows, as above. The Playwright report keeps its 14 days.
4. **Failed live runs.** Proposed: published, as above. The alternative publishes only runs with no failed case, which would hide the results that matter most.

## Out of scope

- Publishing results from pull requests, and comments with report links on pull requests.
- A trend across runs, unless the owner chooses it in question 2.
- Notifications of failed or inconclusive live runs.
- A custom domain for the site.
- The load test and its section of the README (007).

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | `npm test` and `npm run test:live` write Allure results, and the new command builds the report locally with only Node.js |
| AC2 | In both reports, every test carries the mode, the title names it, and the environment section shows only the named fields of "The reports" |
| AC3 | The live report lists each question's cases with property and verdict, shows inconclusive cases apart from passed and failed with their reason, and keeps `runs.json`. Its counts, read from the summary file, are the same as the counts the live run prints, including cases not run. A question with a failed and an inconclusive case is shown as failed. Checked on the repeated suite in simulated mode and on the first live run on `main` |
| AC4 | The live workflow searches the Allure results for the key before uploading them. The search finds a planted fake value in every form it reads, checked with a temporary change |
| AC5 | After a push to `main` and after a live run on `main`, the public site shows the landing page and both reports, and each publication keeps the other mode's report. No pull request run publishes anything, and the publishing workflow reads only runs on `main` in this repository whose event is a push (simulated) or a schedule or manual dispatch (live). The pull request and live workflows gain no permission to write to Pages |
| AC6 | The landing page shows, for each mode, what it proves, the date, the commit, the run link and the counts, with the date of the last live run first, and says so when a report is not available. When the latest live run was not published, it shows the previous report with its own date and a note on the newer run |
| AC7 | Following the README on a fresh clone, with Node.js installed and no key, a reader installs, runs the simulated suite and builds the report. The README links the public site and explains simulated, live and inconclusive results |
| AC8 | `npm test`, the type check and the linter pass. The pull request workflow still finishes in under 10 minutes and uses no secrets. A secret scan of the full history finds nothing |

AC4 is checked with a temporary change, removed before the commit. AC3 for live and AC5 need runs on `main`, so they are checked after the merge, as in 004 and 005.
