# 011: Portfolio presentation

**Status:** Approved on 2026-12-20. Amendment "Shared local server" (part 7) approved on 2026-12-20. The sentence on Claude Code (owner's decision 4) changed with the owner's approval on 2026-12-21
**Depends on:** [000: Project overview](000-overview.md), [006: Reporting](006-reporting.md), [008: Landing page design](008-landing-page.md), [010: Security policy](010-security-policy.md)

## Goal

Every feature of spec 000 exists. The project is meant as a portfolio piece for a QA Automation Engineer, read by recruiters and hiring managers, often for less than a minute. What they see first does not show the work yet:

- The README is the operating manual: about 320 lines of variables, quotas and publishing rules. It has no picture, no diagram, no figures at a glance and nothing about its author.
- It says the project was "driven with Claude Code", but not which decisions were the owner's. That is the first thing an interviewer will ask.
- The "Live run" badge at the top turns red when Gemini fails a case. That is a correct result of the framework, but a reader of the badge sees a broken project.
- The weekly live run stops by itself after 60 days without activity in the repository, and Google retires models. Months from now, the site may show an old run with no explanation.
- The repository has no licence and no website address, and its name, "chatbox", can read as a typo for "chatbot".

This spec changes how the project is presented, not what it does. It adds no test property, no check and no threshold, and changes the workflows only as listed below. Its one change to existing code beyond the landing page sentence is the amendment of part 7, which shares the load test's server start with the screenshot script instead of copying it.

## Readers

| Reader | Time | Needs |
| --- | --- | --- |
| Recruiter | 30 to 60 seconds, on GitHub, maybe on a phone | What it is, why it is hard, that it works, who made it |
| Hiring manager or senior QA engineer | 5 to 10 minutes | The decisions and their reasons, where to look in the code, how it was built |
| Someone who runs it | As long as needed | Every detail the current README gives |

The new README serves the first two. A guide in `docs/` serves the third.

## Changes

### 1. A short README

In this order:

1. **Title and one line** saying what the project is.
2. **Badges:** the pull request check only, with the live run line of part 3.
3. **Link to the results site.**
4. **The problem and the approach**, in two or three sentences: a chatbot answers differently each time, so exact text comparisons fail, and this project checks properties instead and proves each check can fail.
5. **Pictures**, at most three: the chat page with a correct answer and a refusal, the results landing page, and an Allure report. The caption of the chat picture says that it shows the simulated provider, not Gemini (principle 6). See "Screenshots".
6. **Figures at a glance**, in two groups kept apart (principle 6):
   - *Simulated, on every pull request:* 6 properties, 3 browsers, and the number of tests, saying that each UI test counts once per browser. The load test result goes here too, saying that it measures the Express application and the simulated provider only.
   - *Live, every week:* 44 questions with 5 runs each, against one Gemini model.

   A figure that changes as tests are added is rounded down, such as "more than 450 tests", so it stays true.
7. **Architecture diagram** in Mermaid, which GitHub draws without an image file: the page and the API tests reach the Express server, the server reaches a provider interface, and behind it the simulated provider, with its faults, or Gemini. A second part shows the workflows: pull request checks, live run, load test, and publishing to GitHub Pages.
8. **Decisions**, see part 2.
9. **Quick start:** `npm ci`, `npx playwright install`, `npm test`, with one line on Windows PowerShell, and a link to the guide for everything else.
10. **Where to look in the code:** five to seven entry points, each with one line, such as the property checks in `tests/support/checks/`, the fault injection in `app/server/providers/simulated-faults.ts`, the page objects and the workflows.
11. **How the project was built:** the cycle of spec, approval, plan, tasks and review, the table of specs that exists today (with 011 added), and the sentence on the use of Claude Code (open question 4).
12. **Author:** see open question 2.
13. **Security and licence:** one line each, linking `SECURITY.md` and `LICENSE`.

What the current README has at its top moves into these parts: its introduction into points 1 and 4, the line "Results:" into point 3, and the "Highlights" list into points 4, 6 and 8. Nothing of them is lost; what repeats is said once.

The README has at most about 150 lines. On the repository's main page, the README comes below the list of files, so a visitor first sees that list and the "About" box: the description, the website and the topics (part 5). The README itself is measured in the view of the file, `README.md` on GitHub: at 1280 × 800 and at 390 px wide, its first screen shows the title, the line, the link to the results and the problem. `docs/PROGRESS.md` is not linked as "the current state" from the top. It is linked from "How the project was built", as the project log, and from the guide wherever it holds evidence, such as the load test measurements and the calibration misreads.

### 2. Decisions

A section of five to seven decisions, each in one or two lines: the decision and its reason, with a link to its record in `PROGRESS.md` or to the principle in the constitution. They are chosen from the decisions already recorded, for example:

- Check properties, not exact text (principle 3).
- Every check is seen to fail, through faults that a test requests with a header, so parallel tests cannot affect each other (principle 5).
- A third live verdict, inconclusive, so an outage is neither a pass nor a failure.
- Rules instead of a second model as judge: cheap, explainable and deterministic.
- Zero tolerance for invented facts, a revealed prompt, a changed role or a script that ran; tolerance for the rest, over 5 runs.
- Pull requests in simulated mode, free and stable; live runs weekly, never blocking a merge (principles 17 and 18).
- The key is searched for in every report before anything is uploaded.
- The chatbot is not hosted publicly, because of Gemini's terms for the EEA.

The owner chooses the list and confirms that each is a decision they can explain in an interview. Their voice is set by open question 4.

### 3. The live badge

The "Live run" status badge leaves the README. In its place, next to the pull request badge, a line of plain text that never changes, "Live results against Google Gemini →", links to the results site. It says where to look and promises no schedule, so it stays true if the weekly run stops (part 4). It shows that a live run is set up, without a status that turns red with no explanation. The line is text, not an image, so no outside badge service is used. The live result stays on the results site, whose landing page explains passed, failed and inconclusive. The pull request badge stays: it shows that the code and the checks work.

### 4. Staying current

Today, after 60 days without activity in the repository, GitHub disables the scheduled live run. The site is built only after a push to `main` or a live run, so once the schedule stops, nothing rebuilds it: it keeps showing the last run, with its date, and the "weekly run may have stopped" note of 008 never appears. If Google retires `gemini-3.5-flash-lite`, the live run fails.

Proposed (open question 6):

- **Say it honestly.** The landing page sentence "asks a real model the same questions every week" becomes "asks a real model the same questions every week while the project is maintained". The README says the same. The date of each run is already shown.
- **A maintenance section in the guide**, with what to do and not only what to look at:
  1. In Actions, check whether "Live run" is still enabled. If not, enable it with `gh workflow enable live.yml`, or from its page, and run it once by hand.
  2. Check the last live run. If it failed because the model was retired, changing the model follows the project's cycle, as any change does.
  3. Check the quota in Google AI Studio.
- **The owner follows that section** about every six weeks, with a reminder kept outside the repository. Nothing is automated. GitHub does not define exactly what counts as activity: a merge to `main` counts, and looking at the project does not. The routine therefore does not prevent the schedule from stopping: it notices it and starts it again.

### 5. GitHub details

- **Licence:** a `LICENSE` file with the MIT licence. The copyright line is set by open question 3.
- **Website:** the repository's website field points to the results site.
- **Name:** see open question 1.
- **Pinned:** the owner pins the repository on their GitHub profile. This is the owner's step, not an acceptance criterion.

The topics already set stay as they are.

### 6. The guide

`docs/guide.md` receives every section of the current README that the new one does not keep: requirements, modes, running the tests, live mode, the reports, publishing, the load test, what a live run proves, and the commands. Their content does not change, only headings and links, and the maintenance section of part 4 is added. Nothing is lost.

No file in the repository links to an anchor of the README today, apart from the landing page's link to `#readme`, so moving sections breaks no outside link. Links inside the moved sections are updated.

### 7. Shared local server (amendment of 2026-12-20)

The code review of 2026-12-20, asked for by the owner, found that `scripts/load-test.ts` holds the code that checks a port, starts the server in simulated mode, checks its mode and stops it, and that the screenshot script of this spec would copy it a third time; `tests/support/live-server.ts` has its own version for the live provider tests. A third copy written on purpose is the opposite of what a portfolio should show.

So this code moves, once, to a module that both scripts use:

- **`scripts/local-server.ts`** starts `app/server/main.ts` in simulated mode on `127.0.0.1` and a given port, waits for its own start line, checks `/api/health`, and stops it. It never reads `.env`.
- **The server never receives `GEMINI_API_KEY`**, even if it is set in the terminal. This is the one change of behaviour for the load test: in simulated mode the server never used the key, and now it cannot.
- **Every message a user of the load test sees stays the same**, such as the busy port message that names `LOAD_PORT`. Each script passes its own words where they differ.
- **`tests/support/live-server.ts` does not change.** It starts the server in live mode against a stand-in for Gemini, and keeps its output for the tests, so it has other needs.
- The load test's k6 part, its thresholds, its summary and its workflow do not change.

## Screenshots

- Taken in simulated mode, from a local server, with the fictional shop only. No key, no personal data and no browser bookmarks or tabs appear (principles 13 and 15).
- The landing page and the Allure report come from the public site, which shows only published results. Taking them loads a few pages once, which `SECURITY.md` allows as reading its pages, not as an automated scan.
- PNG files in `docs/images/`, each under 200 KB, with alt text that says what they show.
- Proposed: a script, with Playwright, which is already a dependency, takes them, so they can be taken again when the page changes. Like `preview-landing.ts`, it is run by hand and is not part of `npm test`.

## Checks

| Check | How |
| --- | --- |
| Nothing lost | Every paragraph, table and code block of the old README is in the new README or in the guide. The comparison is recorded in the tasks |
| Links | Every relative link in the README and the guide reaches an existing file and anchor. Each outside link opens once |
| Figures are true | The number of tests is at least the stated figure, from `playwright test --list`. The other figures match spec 000 and the last measurements |
| First screen | A screenshot of the view of `README.md` on GitHub, from the feature branch, at 1280 × 800 and at 390 px wide, shows what part 1 requires |
| Modes apart | The chat picture's caption names the simulated provider, and the figures are in the two groups of part 1 |
| Diagram | GitHub draws the Mermaid diagram on the branch page |
| Images | Each is under 200 KB, has alt text, and shows no key, personal data or browser chrome beyond the page |
| Landing sentence | The landing page test checks the new sentence, and fails against the old one before the change |
| Licence | GitHub's API reports the MIT licence after the merge, and nothing before it, which is its proof |
| Website | GitHub's API reports the results site as the website |
| Rename, if chosen | No link in the README, the guide or `SECURITY.md`, and not the website field, points to `https://mariotama.github.io/chatbox-qa-playwright/`. After a new publication, the site is served at the new address and the landing page's repository link uses the new name. The badge uses the new name, and the git remote is updated |
| Shared local server | `npm run test:load` passes as before. With `LOAD_FAULT=provider-error` it fails as before, and with its port taken it stops with the same message. The screenshot script starts its server through the same module. The server's environment, read in the module, has no `GEMINI_API_KEY` |
| Nothing else moves | `npm test`, the type check and the linter pass. No file under `app/` or `.github/` changes, and under `tests/` and `scripts/` only the landing page test, the landing page sentence, the screenshot script, `scripts/local-server.ts`, `scripts/load-test.ts` and a check example for the server's environment change |

## Out of scope

- New tests, properties, checks or thresholds. No new property test is added; the only new check examples are those of the landing page sentence and of the server's environment.
- Hosting the chatbot publicly (decision of 2026-12-15).
- A video or animated demo.
- A Spanish README.
- Rewriting the records of 000 to 010: specs, plans, tasks and PROGRESS keep what was true when they were written.
- The owner's GitHub profile README.
- Automating the live run's survival, such as a workflow that enables it again (see open question 6).

## Open questions for the owner

1. **Repository name.** Proposed: rename it to `chatbot-qa-playwright` now. The project became public on 2026-12-15, so the name is cheapest to change before its address is shared. What it costs:
   - **The results site address breaks.** GitHub's documentation on renaming a repository says that everything is redirected "with the exception of project site URLs". `https://mariotama.github.io/chatbox-qa-playwright/` stops working, with no redirect, and the site moves to `https://mariotama.github.io/chatbot-qa-playwright/`. A custom domain would avoid this, and is out of scope.
   - GitHub redirects the repository's old address and keeps its settings, rulesets, environments and secrets. Those redirects are lost if a repository is ever created again with the old name.
   - The current README, `SECURITY.md`, `package.json`, the lockfile, the current part of PROGRESS and the git remote change. "chatbox" in the Pending item of 2026-12-15 on the Gemini key is the name of the project in AI Studio, and stays: the name is replaced item by item, never in bulk.
   - The local folder, `c:\Projects\chatbox-qa-playwright`, is not renamed. The path of Claude Code's memory for this project depends on it.
   - The landing page takes the repository's address from GitHub, so it changes at the next publication, which AC10 requires.
   - The repository is renamed first, and only then are the new addresses written: in the README, its live run line, the guide, `SECURITY.md` and the website field. Nothing current may point to the old results address.

   The alternative is to keep the name and change only the README title to "Chatbot QA with Playwright".
2. **Author section.** Proposed: the owner's name, one line with their role, "QA Automation Engineer", and links to their LinkedIn profile and GitHub profile. No email address. The rule of spec 010 against personal details applies to `SECURITY.md` only, so this is a deliberate choice of the owner for the README, not an exception to that rule. The owner gives the name and the LinkedIn address. The alternative is the GitHub profile link only.
3. **Licence holder.** Proposed: the same name as the author section. The alternative is the GitHub username.
4. **Voice and the sentence on Claude Code.** Proposed: the README speaks in the first person, "I", as the owner's work. `docs/guide.md` keeps the impersonal voice of the rest of the documentation, since its content moves unchanged. The sentence on the use of Claude Code must be exact, so the owner confirms it or rewrites it; this draft is only a starting point: "I wrote and approved every spec, made the decisions below and reviewed each step. Claude Code wrote most of the code, one approved task at a time, and a second session reviewed it." The alternative is an impersonal voice in the README too.
5. **Live badge.** Proposed: remove it. The alternatives are to keep it, and accept that it is sometimes red, or a middle option: a fixed text line that links to the results site.
6. **Staying current.** Proposed: say it honestly, add the maintenance section, and the owner checks every six weeks (part 4). The alternative is a small scheduled workflow that enables the live run again through GitHub's API. It would not solve the problem: a scheduled workflow is under the same 60 day rule, so it stops too. It would also need the `actions: write` permission, add a file under `.github/`, which the check "Nothing else moves" forbids, and add one more workflow to review.
7. **Screenshots.** Proposed: taken by a script (see "Screenshots"). The alternative is to take them by hand once.

## Owner's decisions

The owner answered the open questions and approved the spec on 2026-12-20, after two reviews by the review session:

1. **Repository name:** rename it to `chatbot-qa-playwright`, as proposed, knowing that the results site address changes with no redirect.
2. **Author section:** "Mario Tamarit", "QA Automation Engineer", with links to <https://www.linkedin.com/in/mario-tamarit-iborra-b53345286/> and the GitHub profile. No email address.
3. **Licence holder:** Mario Tamarit.
4. **Voice:** the README in the first person, the guide impersonal. The draft sentence was corrected, because the specs are drafted by Claude Code and defined, corrected and approved by the owner. After the second review, whose check of PROGRESS showed that the owner reviewed 001 and the review session reviewed from 002 on, at agreed stops, the owner accepted this sentence: "I set the scope, made the decisions below, and approved every spec, plan and task before any code was written. Claude Code drafted the documents and wrote the code, one approved task at a time, while a second Claude session reviewed the specs, plans and work at agreed stops." On 2026-12-21 the owner changed "below" to "above" in that sentence, because the decisions come before it in the README.
5. **Live badge:** the middle option. The status badge leaves the README, replaced by a fixed text line that links to the results site (part 3). Its wording, "Live results against Google Gemini →", was set after the second review, so it promises no weekly schedule.
6. **Staying current:** as proposed (part 4).
7. **Screenshots:** taken by a script, as proposed.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | The README follows the order of part 1, has at most about 150 lines, and in the view of `README.md` on GitHub, at 1280 × 800 and at 390 px wide, its first screen shows the title, the line, the link to the results and the problem |
| AC2 | `docs/guide.md` holds every section the README no longer keeps, with its content unchanged, and a maintenance section |
| AC3 | The decisions section lists five to seven decisions chosen by the owner, each linked to its record or principle |
| AC4 | At most three screenshots, PNG, each under 200 KB, with alt text, showing only fictional data and no key or personal detail. The chat picture's caption says it shows the simulated provider. A script, run by hand and not part of `npm test`, takes them again |
| AC5 | GitHub draws the Mermaid diagram |
| AC6 | The README follows the owner's answers to open questions 2, 4 and 5 |
| AC7 | The landing page and the README say that the live run is weekly while the project is maintained, and the landing page test checks the new sentence |
| AC8 | `LICENSE` holds the MIT licence with "Mario Tamarit" as copyright holder, and GitHub's API reports it after the merge |
| AC9 | The repository's website field points to the results site |
| AC10 | If the owner chose the rename, the repository, the badge, `SECURITY.md`, `package.json`, the lockfile, the current part of PROGRESS and the git remote use the new name, the AI Studio project name stays, nothing current in the README, the guide, `SECURITY.md` or the website field points to the old results address, and after a new publication the site is served at the new address with the new repository link |
| AC11 | Every link in the README and the guide works, every figure is true, and simulated and live figures are kept apart |
| AC12 | The check "Nothing else moves" passes |
| AC13 | PROGRESS.md records the close of 011, and the README table "How the project was built" has a row for 011 |
| AC14 | `scripts/local-server.ts` holds the one copy of the simulated server's start and stop for scripts, used by the load test and the screenshot script. The load test passes, fails with a fault and stops on a busy port as before, and its server never receives `GEMINI_API_KEY` |
