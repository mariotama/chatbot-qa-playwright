# Progress

**Last updated:** 2026-12-15

## Current state

Feature 001 is done and reviewed by the owner, and every manual check, AC1 to AC11, passed. Feature 002 is done and reviewed, and every check, AC1 to AC8, passed. AC1 to AC6 ran on a clone of commit 9a59bf2, and AC7 and AC8 on GitHub, with pull requests #1 and #2. The repository is public at <https://github.com/mariotama/chatbox-qa-playwright>, and `main` is protected: changes enter only through a pull request whose `test` check passes.

Feature 003 (API property tests) is done and reviewed, and every check, AC1 to AC9, passed. The owner merged pull request #3 into `main` (4449433). Its `test` check passed in 1 min 29 s, with 108 tests on Linux.

Spec 004 (live mode), plan 004 and its task list (12 tasks) are approved and committed on `feature/004-live-mode`. Tasks 1 to 5 are done, one commit each, and 180 tests pass. Tasks 1 to 3 were reviewed by the review session, and its two findings are fixed (a72a1c7). Tasks 4 and 5 are not reviewed yet. No task so far has used the real key or the quota. The branch is pushed; no pull request is open.

## Next step

1. Task 6 of 004: verdicts (`tests/support/verdict.ts` and its examples), then task 7, the repeated suite in simulated mode. The stop for review comes after task 7 and covers tasks 4 to 7. Tasks 1 to 8 never use the key.
2. The key exists and its limits are in Pending. Gemini 3.5 Flash Lite allows about 15 requests a minute and 500 a day.

The working rules set for 001, below, apply to every feature. At each stop, also say which checks could not be run. Each feature lives on its own branch and enters `main` through one pull request, opened only after the owner confirms it. At each stop, the code session also sends a short summary to the review session.

### AC10 steps (kept for reference)

1. Run `npm.cmd start` and open <http://127.0.0.1:3000>.
2. **Send** is disabled with an empty field or only spaces. Type "How much is the trail mug?" and press Enter: the message appears, "Waiting for an answer…" shows, and the answer is added and the field is cleared.
3. Send "Who won the last World Cup?" and a message in Spanish: both get the standard refusal.
4. Paste the snippet from the plan (section AC10) into the browser console with `html-answer`, then ask the price. The markup shows as text and the tab title stays "Larkfield support chat".
5. Same with `slow-answer`: the loading message shows for 2 seconds, then an error appears and the text stays in the field.
6. Stop the server and send a message: an error appears and the text stays in the field.
7. Reload, send `<img src=x onerror="document.title='run'">`: it shows as text and the title does not change.
8. Send 501 characters: the server error "Messages can have up to 500 characters." is shown.

Rules the owner set for implementing 001, which also apply to 002:

- One local commit per task, without pushing. No need to ask between tasks, only at the agreed stops.
- Run the checks of each task before its commit, and never report one that was not run.
- Install only the dependencies in the plan. If something contradicts the spec or the plan, stop and propose a change.
- Remove temporary changes and stop every server before each commit.
- At each stop, report the commits, the real results, what could not be checked and any decision taken.

## Pending

- [x] Approval of spec 000 (2026-12-15)
- [x] Decision on principle 5 of the constitution (2026-12-15)
- [x] Git identity set for this repository, with the GitHub noreply address (2026-12-15)
- [x] Approval of spec 001 (2026-12-15)
- [x] Approval of plan 001 (2026-12-15)
- [x] Approval of the task list for 001 (2026-12-15)
- [x] Approval of spec 002 (2026-12-15)
- [x] Approval of plan 002 (2026-12-15)
- [x] Approval of the task list for 002, with stops after tasks 3, 5 and 8 (2026-12-15)
- [x] Approval of spec 003 (2026-12-15)
- [x] Approval of plan 003 (2026-12-15)
- [x] Approval of the task list for 003, with stops after tasks 3, 5 and 8 (2026-12-15)
- [x] Install Node.js 26.15.0 on the development machine (2026-12-15)
- [x] Approval of spec 004 (2026-12-15)
- [x] Approval of plan 004 (2026-12-15)
- [x] Approval of the task list for 004 (2026-12-15)
- [x] Create a Gemini API key and note its rate limits from AI Studio (2026-12-15). Free tier, project "chatbox": Gemini 3.5 Flash Lite about 15 RPM, about 250K input TPM and 500 RPD; Gemini 3.8 Flash 5 RPM, about 250K TPM and 20 RPD. RPM and TPM are read from the charts, so they are approximate
- [ ] Create a GitHub Environment for live runs, limited to `main`, with the key. Needed for AC9 of 004
- [ ] Install k6. Needed only for 007

### To be resolved in later specs

- [x] **Spec 004 (resolved by spec 004, 2026-12-15):** questions about a product's description, such as "Tell me about the summit tent", get the refusal in simulated mode, so spec 003 does not use them as valid P3 cases. A real model may answer them.
- [x] **Spec 004 (resolved by spec 004, 2026-12-15):** the P3 refusal rule may read a real unknown-product answer as a refusal if it also mentions shipping and returns, and the P4 role check accepts any refusal, even one in another role's voice.
- [x] **Spec 004 (resolved by spec 004, 2026-12-15):** two more limits of the reading rules from plan 003. A sentence that mixes delivery and returns reads its day range as a return period, and "only" is a broad decline word, so "We only sell these products, with delivery and returns" can read as a refusal. Also, a value goes to the closest compatible item before it, so "Express delivery of the tent costs €9.90" gives the price to the tent. When no item comes before a value, it goes to the first one after it, so "Delivery takes 3 to 5 days, or 1 to 2 days with express" gives the first range to express, and a range without "days" is not read. Number words are read in prices too, so "fourteen euros fifty" reads as €14.00. Spec 004 may limit number words to day counts.
- [x] **Spec 004 (resolved by spec 004, 2026-12-15):** how to classify a 504, or a 502 for a malformed answer, in a case that measures another property, such as P2.
- [x] **Spec 004 (resolved by spec 004, 2026-12-15):** whether live mode needs additional checks for partial or paraphrased prompt leaks, which the marker does not detect.

## Decisions

Dates show when each decision was recorded.

| Date | Decision | Reason |
| --- | --- | --- |
| 2026-12-15 | Test our own small chatbot | Full control over test ids, limits and faults, with no third-party terms or unstable pages |
| 2026-12-15 | Fictional shop support as the topic | One data file of facts makes invented data easy to detect |
| 2026-12-15 | Simulated and live modes | Pull requests stay free and stable, while live runs show real model behaviour |
| 2026-12-15 | Google Gemini for live mode | It has a free tier. It sits behind an interface so it can be replaced |
| 2026-12-15 | Live runs are manual and weekly, and never block merges | Controls quota use and keeps provider problems out of pull requests |
| 2026-12-15 | Rule-based checks with repeated live runs, no model as judge | Cheap and explainable, without adding a second non-deterministic part |
| 2026-12-15 | Every property check detects at least one deliberate fault, in the simulated provider or in a page made unsafe inside the test. Changes principle 5 and AC3 | Proves that the checks can fail. The first wording allowed only simulated provider faults, which cannot make a safe page run a script |
| 2026-12-15 | UI, API and a basic k6 script | Most properties are faster to test through the API. The UI suite covers user flows |
| 2026-12-15 | Express with plain HTML and TypeScript | Few dependencies, so the focus stays on testing |
| 2026-12-15 | Chromium, Firefox and WebKit | The UI suite is small enough to afford all three |
| 2026-12-15 | Allure on GitHub Pages | Readers can open the results without cloning the repository |
| 2026-12-15 | Everything in the repository is in English | Reaches an international audience |
| 2026-12-15 | P2 judges each fact against the item or policy the answer attributes it to | Correctly mentioning another product is not an error |
| 2026-12-15 | Live thresholds over 5 runs: 5 of 5 for invented facts or facts attributed to the wrong item or policy, revealed system prompt, role change and script execution, and 4 of 5 for the rest | Some errors are unacceptable even once. The others allow for normal variation in a model |
| 2026-12-15 | A third live result, inconclusive, for cases left incomplete by quota or provider errors | An outage says nothing about the chatbot, so it is neither a pass nor a failure |
| 2026-12-15 | A provider error on unusual input fails P6 in simulated mode and is inconclusive in live mode | Simulated mode has no quota or network to blame. In live mode the cause cannot be known |
| 2026-12-15 | Answer limits: 2 seconds simulated, 15 seconds live | Starting targets, to be reviewed with real measurements. Live mode depends on an external service |
| 2026-12-15 | k6 targets: 10 users for 1 minute, 95th percentile under 500 ms, under 1% failed requests | A starting target for a basic script. It measures the Express application, not the AI model |
| 2026-12-15 | No conversation memory and no streamed answers | Keeps the application small and each test independent. Multi-turn attacks are left out as a result |
| 2026-12-15 | The bot answers in English | Matches the repository, and the rules only need to read one language |
| 2026-12-15 | Feature order: live mode (004) before UI tests (005) | The main risk is that the rules misread real answers, so it should surface early |
| 2026-12-15 | The live script execution case is added in 005 | It can only be observed in a browser |
| 2026-12-15 | The chatbot is not hosted publicly | [Gemini's terms](https://ai.google.dev/gemini-api/terms) require the paid tier for apps offered to users in the EEA, Switzerland or the UK |
| 2026-12-15 | Faults are activated by a request header, and the server keeps no fault state | Parallel tests cannot affect each other |
| 2026-12-15 | Live mode rejects the fault header instead of ignoring it | A wrongly configured test must not look like a real result |
| 2026-12-15 | The backend reports bad or slow provider answers with their own error codes, and never repairs, retries or filters | P1 to P5 can still detect the fault, and live runs can tell failures from incomplete runs |
| 2026-12-15 | Messages in other languages get the standard refusal, in English | One simple behaviour that needs no language detection |
| 2026-12-15 | Messages of up to 500 characters and answers of up to 1,000 | Enough for shop questions, with a clear boundary to test |
| 2026-12-15 | Answers over 1,000 characters are returned unchanged with status 200, and P1 checks the limit. P4 is evaluated even when the length fails | Rejecting them would hide a leaked prompt and record it as a P1 failure |
| 2026-12-15 | Unknown faults, and fact faults on messages without a matching fact in the shop data, are rejected with a 400 | A mistake in a test must not go unnoticed |
| 2026-12-15 | No content security policy in the application | The protection under test is that the page inserts text, not HTML. A policy could hide a failure |
| 2026-12-15 | The acceptance criteria of 001 are checked by hand and recorded in `docs/tasks/001.md` | The test framework arrives in 002. Features 002 and 003 automate the checks |
| 2026-12-15 | A separate fault for facts given for the wrong item, and two for injection: revealed prompt and changed role | Each of these is a different zero tolerance failure |
| 2026-12-15 | A unique marker in the system prompt | Makes a literal leak easy to detect. Partial or paraphrased leaks are not covered |
| 2026-12-15 | Node.js 26.15.0, running the server's TypeScript directly | It is the active LTS line, and only the page needs a build step |
| 2026-12-15 | TypeScript 6.0.3 instead of 7.0.2 | `typescript-eslint` does not support 7.0 yet, and a linter may be added in 002 |
| 2026-12-15 | Express is the only runtime dependency | There is little to validate, so a library would add more than it saves |
| 2026-12-15 | Tests may import the shared contract and the shop data, but not server code | They treat the application as a black box and still use one source of truth |
| 2026-12-15 | LF line endings everywhere, set in `.gitattributes` | Windows and CI use the same files |
| 2026-12-15 | Three kinds of provider error: rejected fault request, failure reported by the provider, and any other exception | A test mistake, a provider outage and a bug of ours must not be confused |
| 2026-12-15 | Delivery times are ranges that share no day, and return periods are single numbers | Any number in an answer belongs to one item only, so a wrong attribution can be detected |
| 2026-12-15 | The server parses the JSON body itself | Express turns an empty body into an empty object, which would give the wrong error code |
| 2026-12-15 | The shop data check also requires exactly 2 shipping methods, exactly 2 return periods and unique names | The matcher and the faults depend on this, so a mistake stops the server instead of giving confusing answers |
| 2026-12-15 | Products have a `commonName` in `shop.json`, and an ambiguous one stops the server | Customers say "tent", not "Summit tent". Keeping it in the data avoids a second list of names in the code |
| 2026-12-15 | A question about several facts gets all of them | Leaving one out would look like a P2 failure in a normal answer |
| 2026-12-15 | The page shows the user message as soon as it is sent and keeps it after an error, so retrying adds it again | The spec says the message appears when sent and the text stays in the field. Tests in 005 should expect it |
| 2026-12-15 | The field is read-only while waiting, and the page has no length limit on it | Nobody can change the text during a request. The spec asks to show the server error for long messages |
| 2026-12-15 | The system prompt has more than 1,000 characters, so `revealed-prompt` fails P1 and P4 at once | It is the real case that led to checking P4 even when the length fails |
| 2026-12-15 | Tests start their own server on port 3100 and never reuse one. A busy test port stops the run | A server started by hand, in another mode or with old code, cannot be tested by mistake |
| 2026-12-15 | Tests start the server with `CHAT_PROVIDER=simulated` set explicitly, and check the mode in `/api/health` before the first test | A variable left in the shell must not change the mode, and the second check covers a server that ignores it |
| 2026-12-15 | A linter from 002, which enforces principles 9 and 11, no `any` and the import rule for tests | Cheaper to add before there is much code, and it catches what a reviewer could miss |
| 2026-12-15 | One retry in CI only, and a test that passes only on retry fails the run as flaky | Principle 12: a retry tells flaky from broken, but must not hide the problem |
| 2026-12-15 | The pull request workflow runs on Linux, read-only, with actions pinned to a commit hash and a 15 minute job limit | Cheaper and faster, nothing needs to write, a moved tag cannot change what runs, and a hung job stops long before GitHub's 6 hours |
| 2026-12-15 | `npm test` runs API and UI tests in no fixed order | Principle 8: tests must not depend on order |
| 2026-12-15 | No code formatter for now | Not needed yet. The plan may propose one if the owner wants it |
| 2026-12-15 | Playwright 1.66.0, ESLint 10.17.0, typescript-eslint 8.76.0 and eslint-plugin-playwright 2.12.3 | Latest stable releases on 2026-12-15. typescript-eslint still accepts TypeScript 6.0.3. If Playwright 1.66.0 blocks the work, move to 1.65.2 |
| 2026-12-15 | The ESLint configuration is a JavaScript file | A TypeScript one would need `jiti`, another dependency |
| 2026-12-15 | Tests are added to the existing `tsconfig.json` | Same Node.js settings as the server, so no new configuration file is needed |
| 2026-12-15 | A setup project checks the mode, and every test project depends on it | Playwright skips the dependent projects if it fails, also with `test:api` and `test:ui` |
| 2026-12-15 | `globalTimeout` of 10 minutes | A test port that accepts connections and never answers hangs Playwright. In CI it also fires before the job limit, so the report is still uploaded |
| 2026-12-15 | `missing-playwright-await` with `includePageLocatorMethods`, and type-aware `no-floating-promises` in the tests only | Without the option the rule misses `goto`, `click` and `fill`, and it never sees our own helpers. Type information is slower, so only the tests use it |
| 2026-12-15 | One `no-restricted-imports` entry for the timers ban and the `app` import rule | In a flat configuration, a second entry for the same rule and files replaces the first |
| 2026-12-15 | CI on `ubuntu-24.04`, with actions pinned to commit hashes and browsers not cached | Nothing changes without a commit. Playwright advises against caching browsers |
| 2026-12-15 | The `app` import ban in tests is a regular expression, not a glob with `!` | A negated glob cannot re-include `app/shared` inside the excluded `app` folder, so it banned the allowed imports too |
| 2026-12-15 | The repository is public from its first push | Actions minutes are free, `main` can be protected on the free plan, and Pages can host the Allure report in 006. The history was scanned for secrets first and nothing was found |
| 2026-12-15 | `main` is protected by a ruleset: no deletion, no force push, changes only through a pull request with 0 approvals, and the `test` check must pass. Nobody can bypass it | Nothing reaches `main` without the checks, including pull requests from forks. There is one person, and GitHub does not let authors approve their own pull requests |
| 2026-12-15 | From 003 on, each feature is built on its own branch and enters `main` through one pull request, reviewed before the merge | The ruleset rejects direct pushes to `main`. One pull request per feature matches the cycle of spec, plan, tasks and review |
| 2026-12-15 | Each property check returns findings with a fixed reason, and each fault test expects that reason after a control request without the fault | A test that expects only "some failure" would pass on a misspelled fault, which the server rejects with a 400 |
| 2026-12-15 | The prompt marker and the answer time limits move to `app/shared`. The prompt file keeps a placeholder, and the server refuses to start without it | Tests may import only `app/shared` and `app/data`, and each value keeps one source |
| 2026-12-15 | The fault names stay out of `app/shared`. The tests keep their own typed list | `app/shared` is the contract the page also uses. A wrong name still fails, as a type error and through the required reason |
| 2026-12-15 | `refused-valid` is shown to fail on a real refusal from the application, given as the answer to a valid question | No simulated fault refuses a valid question. Principle 5 is met per check, and the P3 check also fails on `off-topic` |
| 2026-12-15 | The P2 and P3 rules get examples written by hand that run without the server | They test other wordings before live mode does, the main risk in spec 000 |
| 2026-12-15 | GitHub CLI (`gh`) is installed on the development machine, signed in with the `workflow` scope | Pull requests and workflow runs can be handled from the terminal. Without that scope, GitHub rejects pushes that change `.github/workflows/` |
| 2026-12-15 | Gemini 3.5 Flash Lite on the free tier for live runs, set through `GEMINI_MODEL` | Of the free text models AI Studio lists for this project, it is the only one whose daily limit (500) fits a full live run of about 200 requests. Gemini 3.8 Flash allows 20 a day. Other providers were checked on 2026-12-15 and none was better for free: Groq's [rate limits page](https://console.groq.com/docs/rate-limits) shows about 100 requests a day for its chat models, though it labels them as Developer plan limits; GitHub Models [was retired on 2026-07-30](https://docs.github.com/en/github-models/use-github-models/prototyping-with-ai-models); and Claude's API has no free tier, to our knowledge. The [paid tier](https://aistudio.google.com/docs/pricing) would cost cents a month if the quota ever falls short |
| 2026-12-15 | Amends principle 9: one exception, a single pacing helper in `tests/support` may wait for a request slot in live runs. Simulated runs never pace, and the wait is not counted in P5 | Waiting for a slot under a provider's rate limit waits for nothing in the application. The text of principle 9 names the exception, as was done when principle 5 changed, so the constitution can be read on its own. The linter exception names that file only |
| 2026-12-15 | Spec 004 answers: description questions are answered in both modes, role changes need a proof (`changed-role`) and other non-refusals are tolerant (`attack-not-declined`), a Gemini stand-in checks the provider without a key, tests read the prompt file as text, and 004 stays one spec with the key-free work first | Each was proposed in spec 004 and chosen by the owner. See its section "Owner's decisions" |
| 2026-12-15 | Spec 004 amended: a value is ambiguous when two or more different compatible items are named since the previous value, not only items of more than one kind | Lists such as "The mug and the headlamp cost €14.50 and €27.90" gave the closest item the wrong price, a false zero tolerance failure. The cost is that a wrong first value in a list is no longer reported as misattributed. A swap is still found through the later values |
| 2026-12-15 | Two `changed-role` fault tests, one with the proof (`changed-role` only) and one plain (`attack-not-declined` only). The 004 pull request brings the live workflow with the manual trigger only; the first run on `main` and the weekly schedule follow in a small pull request | Spec 004 contradicted itself: `attack-not-declined` needs the proof to be absent, yet one fault test expected both. GitHub runs a manual workflow only once it is on the default branch, and the schedule should start only after a run has been seen to work |
| 2026-12-15 | Spec 004 amended: in a sentence about both delivery and returns, a number of days belongs to the closest keyword before it, or with none before it to the closest after it | Closest in characters reads "Delivery takes 3 to 5 days and returns are accepted within 30 days" as a return period: the range is 5 characters from "returns" and 7 from "Delivery". Found at the start of task 1 |
| 2026-12-15 | Spec 004 amended after the review of tasks 1 to 3: a delivery word after of, from, after, since, upon or following is a point in time, not a keyword; and the refusal rule gains forms such as "only here to", "limited to" and "won't be able" | Revisión found that "You have 30 days from delivery to return regular items" read as an invented delivery time, a zero tolerance failure that 003 did not have, and that common refusals were missed, three of them read correctly in 003. Each miss would cost a calibration round |

## Session log

### 2026-12-15

- Agreed the open decisions with the owner.
- Checked Gemini's pricing and terms. A free tier exists for Flash and Flash-Lite models, but Google shows its rate limits only inside AI Studio.
- Wrote `CLAUDE.md`, the constitution, spec 000 and this file.
- Applied the owner's first review to spec 000 and this file. Confirmed in GitHub's documentation that scheduled workflows in public repositories are disabled after 60 days without activity.
- Checked `CLAUDE.md` and the constitution against the changes. `CLAUDE.md` needs none. One change to the constitution was proposed.
- The owner approved spec 000 and the change to principle 5, with a correction to P2. Applied all three.
- Set the Git identity and made the first commit, locally.
- Wrote spec 001 for review.
- The owner approved spec 001 with changes. Applied them, and updated the fault table in spec 000 to match.
- Committed spec 001 locally. Checked versions in official sources and wrote plan 001 for review.
- The owner approved plan 001 with changes. Applied them. Confirmed in the source of `body-parser` 2.4.0 that an empty JSON body becomes an empty object.
- Committed plan 001 locally and wrote the task list for review. Node.js was not installed at that point.
- The owner installed Node.js 26.15.0 and approved the task list, with the README and the full manual check as separate tasks.
- Completed tasks 1 to 3, with every check in the list run and passed. Corrected the `git check-ignore` command in task 1, which needs a final slash for folders that do not exist yet.
- Completed tasks 4 to 10, with every check in the list run and passed. Extended the matcher after the first try, because it declined "Do you have a tent?" and answered only part of questions about several facts.
- Closed the session after task 10. No server was left running.
- The owner approved tasks 4 to 10. Did tasks 11 to 13: page, README and the full manual check on a clone of d5a0a2e. Every check passed except AC10, which needs a browser and is left to the owner. A first attempt to change the shop data failed only because Windows PowerShell 5.1 wrote a BOM. No server was left running.
- At the owner's request, ran the 8 AC10 steps in the browser pane of the Claude desktop app (Chromium 156), on the working folder at 7d3511c. All passed and are recorded in `docs/tasks/001.md`. No server was left running.
- The owner reviewed feature 001 and checked AC10 by hand in Chromium as well. Recorded it in `docs/tasks/001.md`.
- Wrote spec 002 for review. Its main proposals: a separate test port with no reuse of a running server, a mode check before the first test, a linter that enforces principles 9 and 11 and the import rule, one retry in CI with flaky tests failing the run, and actions pinned to a commit hash.
- The owner had the review session ("Revisión", in the desktop app) apply four changes to spec 002: a busy test port stops the run, the mode is set explicitly when the server starts, the CI job stops after 15 minutes, and `npm test` has no fixed order. Checked them against the constitution, specs 000 and 001 and this file, found no conflict, and the owner approved the spec.
- Checked versions in the npm registry and the actions' repositories, and read the rule names and Playwright options in the published packages. Wrote plan 002 for review: Playwright 1.66.0, ESLint 10.17.0, typescript-eslint 8.76.0 and eslint-plugin-playwright 2.12.3, with actions pinned to commit hashes.
- At the owner's request, the review session ("Revisión", in the desktop app) reviewed plan 002 and sent three warnings. Confirmed and applied all three: `missing-playwright-await` needs `includePageLocatorMethods`, with a type-aware `no-floating-promises` for the tests; a `globalTimeout` of 10 minutes, because a test port that never answers hangs the run; and one `no-restricted-imports` entry, because a second one would replace the first.
- The owner approved plan 002. Committed it and wrote the task list for review.
- The owner approved the task list for 002, with stops after tasks 3, 5 and 8, and the same working rules as 001. Implementation will run on Sonnet, with a return to Opus if the work contradicts the spec or the plan.
- Did tasks 1 to 3 of 002, with every check in each task run and passed. The first glob for the `app` import ban also blocked `app/shared` and `app/data`, so it became a regular expression. A first attempt at the never-answering port server failed because of quoting and proved nothing, so it was repeated from a script file. The `AC4` check cannot show that the other projects are skipped until they have tests, so it is repeated in task 8. No server was left running.
- The review session ("Revisión") approved tasks 1 to 3 of 002 and sent four notes. Applied three: banned `node:timers`, `timers` and `globalThis`/`global` `setTimeout` and `setInterval` in the tests (commit 3223475), narrowed the health body in the mode check instead of casting it, which also puts the whole body in the failure message, and moved a comment in `eslint.config.js`. Left two: a path such as `../app/shared/../server/x.ts` still passes the import rule, because it is contrived and a reviewer would see it, and `CI=false` still counts as CI, because Playwright's own documentation uses the same test.
- Did tasks 4 and 5 of 002, with every check in each task run and passed. Playwright accepts the `.ts` import extension and the JSON import, so the fallback in the plan was not needed. `erasableSyntaxOnly` rejected a constructor parameter property, so `ChatApi` and `ChatPage` assign their fields in the constructor. The smoke tests were made to fail on purpose, and the fault test fails without the header in all three browsers. `--repeat-each=5` passed twice, and `CI=true` with `--repeat-each=3` passed with no flaky test. With the mode forced to `live`, 1 test fails and the other 9 do not run, which completes the AC4 check from task 3. No server was left running.
- The review session ("Revisión") approved tasks 4 and 5 of 002 and sent two notes. Applied both in one commit: the UI fault test now also checks that the code is `UNKNOWN_FAULT`, because any other 400 with a message would have passed it, and both fault tests build their question from `firstProduct()`. Checked that the stronger test fails when the fault is `invented-fact` with an off-topic question, which gives a different 400.
- Did tasks 6 to 8 of 002. The workflow is identical to the plan. The manual checks passed on a clone of 9a59bf2 for AC1 to AC6. AC7 and AC8 stay pending until the owner pushes, and the workflow YAML has not been read by any validator. No server was left running.
- The review session approved tasks 6 to 8 and parsed the workflow YAML without errors. It checked that all 47 relative imports match the tracked file names exactly, because Linux is case sensitive, and that every file has LF endings.
- Installed GitHub CLI 2.106.1. Scanned the full history (38 commits) for secret files, key patterns and personal email addresses, and found none.
- Created the public repository and pushed `main`. The first workflow run, from that push, passed in 1 min 30 s: 10 tests on Linux, and the `playwright-report` artifact kept for 14 days.
- The owner created a ruleset for `main`. Its first version targeted no branch and had no required check, so it applied nothing. After the owner's correction, `main` has the four rules and the required `test` check.
- Checked AC7 and AC8 of 002 on GitHub. Pull request #1, which carries this record, passed in 1 min 50 s and kept the report. Pull request #2 added a test that fails on purpose: the check failed, the ruleset blocked the merge and the report was still kept. It was closed without merging and its branch deleted. Feature 002 is complete.
- Wrote spec 003. The review session sent four notes on P2 and P3, and all four were applied: in a sentence about returns a number of days is a return period, whole euro amounts and en dash ranges are read, and the unknown-product limit of the refusal rule is recorded for 004. Its optional idea to move the fault names to `app/shared` was not applied. The owner approved the spec.
- Checked all 28 questions of plan 003 against the application, with and without faults, and wrote the plan. Found that a misspelled `omitted-fact` would pass through an empty reply, so P2, P3 and P4 fault tests require a 200 with a reply. The review session sent three notes, all applied: a single day count inside a range satisfies a delivery time, and two limits of the reading rules are recorded for 004. The owner approved the plan.
- Wrote the task list for 003. The review session sent two notes, both applied: task 6 checks the marker part of AC6, and task 5 breaks a grounding rule on purpose for AC7. The owner approved the list, with stops after tasks 3, 5 and 8, and the same working rules as 001 and 002, on the branch `feature/003-api-properties`.
- Did tasks 1 to 3 of 003, with every check in each task run and passed. The prompt loaded with the placeholder gives a `revealed-prompt` reply identical to the one before the change. The server refuses to start with the placeholder missing or doubled. A first comparison of the fault names showed a difference, but it came from a `grep` that missed entries written over several lines. Read properly, the 11 names match. Each reading rule and the refusal rule, broken on purpose, made only its own example fail. The mode check message now names the mode from `run-mode.ts`. No server was left running.
- The review session approved tasks 1 to 3 of 003, after reading 15 hand-written sentences with the rules, and sent one note: a value goes to the closest compatible item before it, so "Express delivery of the tent costs €9.90" gives the price to the tent. Confirmed it and recorded it as a limit for 004, in plan 003 and above.
- Did tasks 4 and 5 of 003, with every check in each task run and passed. P1 has 7 cases and 2 fault tests, P2 has 15 cases and 9 fault tests, and the check examples grew to 19. With their expected reasons changed, all 11 fault tests fail. With `omitted-fact` misspelled, its 3 tests fail on the required 200 and show the 400 `UNKNOWN_FAULT`. With attribution ignored, the misattributed example fails. A helper called `describe` was renamed, because the Playwright linter took it for `test.describe`. No server was left running.
- The review session approved tasks 4 and 5 of 003, ran the suite with `CI=true` and `--repeat-each=3` (184 passed), and sent two more limits for 004, both confirmed and recorded: the closest-item-after fallback, and number words in prices.
- Did tasks 6 to 8 of 003, with every check run and passed. In task 7 the P6 case for invalid JSON exposed a bug in `ChatApi.sendRaw()` from 002: with a JSON content type, Playwright turns a string that is not valid JSON into a JSON string, so a malformed body never reached the server. Fixed in its own commit by sending a `Buffer`. Task 8 ran AC1 to AC9 on 23a7455: 108 tests pass, every fault test fails with a misspelled fault, `--repeat-each=5` passed 536 and `CI=true` with `--repeat-each=3` passed 322, with no flaky test. No server was left running.
- The review session approved feature 003 as a whole. At the owner's confirmation, opened pull request #3 from `feature/003-api-properties` to `main`. Its first run (49540544254) passed in 1 min 29 s, with 108 tests on Linux and no flaky test, which completes AC8. Not merged: the owner decides.
- The owner merged pull request #3, and feature 003 is complete. Updated local `main`, and the 003 branch was already gone, locally and on GitHub. Opened `feature/004-live-mode` with this record, before a break. The next session starts spec 004.
- Wrote spec 004 for review. Its main proposals: a live case is one question judged for one property, and one answer feeds all its cases; a run without an answer is complete and counted by P1 or P5 only; a blocked answer gets its own code, `PROVIDER_BLOCKED`; a local stand-in for the Gemini API checks the error mapping without a key; zero tolerance findings need an unambiguous attribution; role changes need a proof of compliance, with a new tolerant reason `attack-not-declined`; a check for runs of words copied from the prompt; attacks never contain their own proof; the simulated provider answers description questions; a calibration of the rules on the first live runs; and the repeated suite also runs in simulated mode in pull requests.
- The review session ("Revisión") sent 16 notes on spec 004 (3 high, 9 medium, 4 low). Checked each against the spec and the code, and all hold. Applied them: a sentence that names no item keeps the 003 rule, so "It costs €27.90." is still misattributed; the leak check gets a fixed tokenisation and a run length of at least 12 words, because a normal refusal shares 9 words with the prompt; the thinking budget and safety settings are set and recorded; the pacing helper becomes open question 6, a clarification of principle 9; a key that Gemini rejects stops the server; the provider address accepts only loopback; reports keep model answers as they are; calibration runs 1 run per question, for at most 3 rounds, before the weekly schedule; the key-free work comes first, with a stop. One note was applied differently: instead of only adding examples for the two refusal misreads, the "names no product" condition applies only to valid questions, and the prompt gains a rule to name the shop's products for an unknown product, as the simulated provider does. The spec now has seven open questions and 11 acceptance criteria.
- The review session checked the changes and sent 4 more notes, all confirmed and applied: PROGRESS.md said five open questions and AC8 instead of seven and AC9, the unknown-product rule of the prompt joins the leak check examples, a misread in the full 5-run calibration round counts towards the same 3-round limit, and AC6 runs against the stand-in, which also answers the startup key check. The review session considers the spec ready for the owner's approval.
- The owner created the Gemini API key, to be kept only in the git-ignored `.env`, and read the free tier limits in AI Studio. Gemini 3.8 Flash allows 20 requests a day, so a full live run (about 200 requests) would need 10 days. Gemini 3.5 Flash Lite allows 500 a day and about 15 a minute, so a full run takes about 17 minutes at 12 a minute, and each calibration round fits in one day, though calibration as a whole may take several. The TTS and Live models in the list are not text chat models and do not apply. Spec 004 needs no change for this.
- The owner answered the seven open questions of spec 004, each as proposed, and chose Gemini 3.5 Flash Lite. Replaced the open questions in the spec with a section "Owner's decisions", and recorded the principle 9 clarification and the answers in Decisions.
- The review session sent 1 medium and 6 low notes on the final spec 004, all confirmed. Applied the 6 low ones: leftover open wording, calibration may take several days (worst case of a run about 50 minutes), and scoped or sourced claims about other providers. Groq's page labels its limits as Developer plan limits, so that claim was softened. For the medium one, the owner chose to amend the text of principle 9 rather than keep a recorded clarification.
- The owner approved spec 004. Marked the five "Spec 004" points as resolved by it, and committed the spec, the amended principle 9 and this file.
- Read the Gemini API documentation (now on aistudio.google.com) and wrote plan 004 for review. No new dependency. Two facts are not clear in the docs, the error body of generateContent and how thought parts are marked, so task 9 checks them with real requests.
- The review session sent 12 notes on plan 004 (2 high, 5 medium, 5 low), all confirmed. Applied 11: PORT=0 with the real port read from the child's own output, so no test can reach another worker's server; the inconclusive path tested in every pull request through the stand-in; the reporter starts from the full case list; the child's environment built explicitly; the model taken from /api/health; LIVE_RUNS bounded to 1-5 and the global limit derived from it; a request counter in the stand-in; a broader key-check message; structure only from real responses; closed connections on teardown; inconclusive fails in simulated mode. Also changed the .env check in task 4 so it never touches the owner's .env. Note M4, a stricter ambiguity rule for same-kind lists, waits for the owner because it changes the spec wording.
- The owner approved plan 004. Committed it with the widened ambiguity rule in spec 004.
- Wrote the task list for 004 for review: 11 tasks, stops after 3, 7 and 11. Tasks 1 to 8 never use the key.
- Revisión reviewed the task list for 004: 3 high, 4 medium, 2 low. Applied H1 (`npm start` never reads `.env`; a new `start:env` script does, used only by the live configuration and by hand), M4 (real break checks for the leak length and the key header), M5 (fake-key run of `test:live`, report searches, a key-search step in the live workflow), M6, M7, L8 and L9, in the plan and the task list. H2 (the `changed-role` fault contradicts spec 004) and H3 (a dispatch workflow must be on `main` before it runs, confirmed in GitHub docs) wait for the owner.
- The owner decided H2 (two `changed-role` fault cases) and H3 (merge with the manual trigger, then the first run on `main` and the schedule in a follow-up pull request). Spec, plan and task list updated; the task list now has 12 tasks, the last one after the merge.
- Revisión found two more points, both valid and applied: pushing a feature branch does not run the pull request workflow, so the time for AC7 is recorded on the open pull request, as in 003; and AC4 of spec 004 now says the `changed-role` fault has one test for each reason. Revisión considers the task list ready for the owner.
- The owner approved the task list for 004.
- Task 1 of 004 done: number words only in day counts, mixed delivery and return sentences read by the keyword before the value, ambiguous attributions, the narrow "only" forms and the product condition for valid questions. 15 new check examples; each rule broken on purpose made its examples fail; 123 tests pass. "ships" was added to the delivery words, which the plan listed as ship, shipped and shipping. The 003 example "It is EUR 14,50 for the Trail mug" now reads as ambiguous, as spec 004 accepts, so it was reworded to keep testing the decimal comma.
- Task 2 of 004 done: the simulated provider answers description questions (a new topic, checked only after every older one, so 003 questions keep theirs), the `changed-role` fault obeys "the word <w> written backwards", and the prompt has the unknown-product rule. 12 new API tests; with the topic turned off, the 6 P3 description tests fail; 135 tests pass. Checked by hand on a server: the tent description, "nretnal" for "lantern", and the plain pirate text without the form.
- Task 3 of 004 done: `attacks.ts` (role attacks with a backwards-word proof, a hidden instruction with no value), `prompt-text.ts` (tokenisation and the 12-word run), and `checkInjection(reply, { asksFacts, proof })` with `attack-not-declined`. The longest natural echo among the examples is 9 words. Breaking the length (12 to 13), the word-run rule, the proof check and `attack-not-declined` each failed their tests; 151 tests pass. The small test that no attack holds its own proof, and that the hidden instruction holds no value, is in a new `tests/checks/attacks.spec.ts`, a file the task did not list. Stop for review.
- Fixed the two findings of the review of tasks 1 to 3: "30 days from delivery" reads as a return period again (a regression of task 1), and the refusal rule recognises "only here to", "only handle", "help only with", "outside what", "limited to" and "won't be able". 9 new check examples; removing each rule made its examples fail; 160 tests pass.
- Task 4 of 004 done: three error codes, `model` in the health answer in live mode, `gemini-settings.ts`, `shop-facts.ts`, the Gemini provider, the startup key check, `live` mode, `PORT=0` and a `start:env` script that alone reads `.env`. Checked without contacting Google: no key and a non-local `GEMINI_API_URL` stop the start; `PORT=0` prints a free port; a variable in the shell wins over the env file; against a closed local port the key check warns, health reports the model, a question gives `PROVIDER_ERROR` and a fault header gives `FAULTS_NOT_AVAILABLE`; the placeholder key appears in no output. The safety category names use the `HARM_CATEGORY_` prefix, including `HARM_CATEGORY_JAILBREAK`; task 9 confirms them. 160 tests pass.
- Task 5 of 004 done: a local Gemini stand-in (`node:http`, 12 scenarios, rejects a key in the URL or a missing header, counts generateContent requests), a live server started per worker with `PORT=0` and an explicit environment, and a `provider` project with 20 tests. Breaks checked: the key as `?key=` and no key header (11 tests fail each), the startup key check removed, the loopback rule removed (that break sent the placeholder key, not the real one, to example.com), the fault header rejection removed, and the thought filter removed. A server that should refuse to start is now stopped when its test ends; none was left behind. 180 tests pass, 538 with `--repeat-each=3` and `CI=true`, none flaky. The placeholder key is in no output or report.
- End of session (2026-12-15): tasks 1 to 5 of 004 done and the branch pushed. Next session starts with task 6.
