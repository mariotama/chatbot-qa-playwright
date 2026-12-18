# 008: Landing page design

**Status:** Approved on 2026-12-18
**Depends on:** [000: Project overview](000-overview.md), [006: Reporting](006-reporting.md)

## Goal

Make the landing page of the published site show, at a glance, whether each run went well and where to look when it did not, and say in a few lines what the project is. A visitor, for example a recruiter, should understand the page within ten seconds, without reading paragraphs.

Today the page is plain text in grey boxes. The result of each run, such as "148 passed, 0 failed", sits in the middle of a sentence, and nothing changes when a run fails.

This spec changes how the page looks and what it puts first. It keeps every rule of spec 006 on what the page shows and on loading nothing from other sites. It does not change the Allure reports (see question 3).

## What the page shows

Top to bottom:

1. **About the project.** The title, two or three sentences on what is tested (a customer support chatbot for a fictional shop, its API, its page, a real model on a schedule and a load test), the main tools (Playwright, TypeScript, Allure, k6, GitHub Actions), and a link to the repository and its README.
2. **The live block**, first, as spec 006 requires, then **the simulated block**. Each block shows:
   - a status banner (see "Status of a run");
   - the counts as large numbers, one tile each: passed, failed, inconclusive and not run cases for live, and passed, failed, flaky and skipped tests for simulated;
   - the date of the run, the commit, a link to the workflow run, and for live the model, the runs per question and the requests per minute;
   - the sentence of spec 006 on what the mode proves and what it does not;
   - a prominent link to the report;
   - when question 1 is chosen as proposed, the names of the tests that failed or were inconclusive. A run published before 008, such as the live run on `main` today (run 50047832402), has no names in its summary file. Its block then shows the counts only, with no empty list and no error.
3. **The build date.**

The two blocks stay separate and are never added together (principle 6). No count, total or percentage combines them.

## Status of a run

Each block gets one status, decided by a pure function so that every case has a check example:

The rows are read top to bottom, and the first that holds gives the status:

| Mode | Status | When |
| --- | --- | --- |
| Either | No report | No report is available, as in spec 006 |
| Live | Failures | At least one case failed, or at least one test failed. A test can fail outside the cases, for example while it prepares a question |
| Simulated | Failures | At least one test failed |
| Either | Incomplete | The run did not finish normally: its Playwright status is `timedout` or `interrupted`, even with no failure |
| Live | Incomplete | At least one case is inconclusive or did not run, or the run has no cases at all |
| Simulated | Needs attention | At least one test is flaky or skipped, or the run has no tests at all |
| Either | All passed | None of the above: the run finished normally, it has at least one case or test, and every one passed |

"All passed" is never shown for a run whose Playwright status is not `passed`, nor for a run with nothing in it.

Two notes add to the status without replacing it:

- **Not published:** the latest live run left no results to publish (spec 006). The note keeps its text and gets the warning style.
- **Old live results:** see question 4.

A failure outweighs everything else, as in the verdicts of spec 000. Flaky and skipped tests are not called passed, because principle 12 says a test that passes only on retry is investigated.

## Design rules

| Rule | Reason |
| --- | --- |
| Green for all passed, red for failures, amber for incomplete, needs attention and the notes, grey for no report | The colours people already read as pass, fail and warning |
| Colour is never the only signal. Each status has its word and a symbol (✓, ✗, !) next to the colour | A reader who does not see colours, or prints the page in black and white, still gets the result |
| A count that is not zero in failed, inconclusive, not run or flaky takes its status colour. Zero stays neutral | The eye goes to what needs looking at |
| Text and its background meet the contrast of WCAG 2.2 level AA: 4.5 to 1 for text and links, 3 to 1 for large numbers and borders. The colours are named constants, light and dark, and the style sheet is written from them. The list of pairs the check example measures is built from the same constants, so no pair the page uses escapes the check | Readable for everyone, and the rule can fail (principle 5) |
| A dark version follows the visitor's system setting, with the same contrast rule | Many people browse in dark mode |
| The page reads well from 320 px wide, with the tiles wrapping onto more lines | It is often opened from a phone, for example from a link in a message |
| Headings, lists and links use the right HTML elements, and the status is text, not only a picture | Screen readers, and the role-based locators of principle 11 if a test reads the page |
| Fonts are the system's own | No font file to load from anywhere |

## What does not change

- The rules of spec 006 on what the page shows, its order, and the note for an unpublished live run.
- The page has no script. Every value from a run is escaped, and links only to `https://` addresses.
- Its Content-Security-Policy stays as it is: no script, styles only inside the page, nothing loaded from anywhere. Symbols are text or SVG inside the page, never an image file.
- The check of the amendment to 006 still passes: a browser that opens the site makes no request to another host and reports no policy violation.
- Where the counts come from: the summary file of the live run and the test counts of the simulated run, as in spec 006. The page never counts anything itself.
- What the runs write, unless question 1 is chosen as proposed: then they also write the names of failed and inconclusive tests (see "Changes to earlier specs").
- The publishing workflow, unless the alternative of question 2 or of question 4 is chosen.

## Checks

| Check | How |
| --- | --- |
| Each row of the status table | A check example per row, in the existing examples of the landing page |
| Escaping and links | The existing examples keep passing. A test name with markup in it shows as text, if question 1 adds the names |
| Contrast | A check example computes the ratio of each colour pair the page uses, links included, light and dark, from the constants that write the style sheet, and fails below the rule. It is seen to fail with a pair that is too pale |
| No other host and no policy violation | The browser check of the amendment to 006, on a site built locally, and on the public site after the merge |
| How it looks | Screenshots of the page built locally with four fixed examples: all passed, live failures, live incomplete with an unpublished note, and no live report. Each in light, dark and 320 px wide. They are shown to the owner at a stop, and kept out of the repository |

## Changes to earlier specs

Only if question 1 is chosen as proposed:

- **006, the summary file** (`RunInfo` in `tests/support/run-info.ts`): it also holds, for each run, the titles of the tests that failed and, in live, of the questions with an inconclusive case. Titles only, never an answer, an error text or a value from the environment (principle 13).
- **006, the landing page:** besides what it lists, each block shows those names, as above.

Every other rule of 006 stays as it is.

## Open questions for the owner

1. **Names of failed tests.** Proposed: below the tiles, the names of failed and inconclusive tests, at most 10 with "and N more", followed by the link to the report. The names link to nothing on their own: a link to one test in Allure needs Allure's own id for it, which the run does not know. The names are our own test titles, never an answer from the model. This needs the runs to write those names into the summary file the page already reads, in both modes. The alternative is counts only, which leaves the data and the reporters as they are.
2. **Load test on the page.** Proposed: not in 008, keeping the decision of spec 007, so the publishing workflow does not change. The alternative is a third block with the latest load test numbers from `main`: requests, failed rate and 95th percentile against their thresholds. It would need the publishing workflow to read the load test's artifact.
3. **The Allure reports.** Proposed: no change. They are a third-party application with their own design, and restyling them would break with each new version. The alternative is to set the options Allure itself offers, such as a logo or a colour theme, if the plan finds them in version 3.34.1. Never its CSS or its scripts.
4. **Old live results.** Proposed: an amber note when the last live run is more than 8 days older than the build, a week plus a day, saying that the weekly run may have stopped. It turns the risk in spec 000 of a disabled weekly run into something visible. The page has no script, so the note is decided when the site is built, and the site is built only after a push to `main` or a live run. If the weekly run stops and nobody pushes, the note never appears, and the page shows the old date first, as today. Two alternatives: no note, since the date is already first; or the note plus a weekly scheduled build of the site, which changes the publishing workflow so the note appears even with no push.

## Owner's decisions

The owner approved the spec on 2026-12-18 and chose each proposal:

1. **Names of failed tests:** shown, at most 10, from the summary file, as proposed. "Changes to earlier specs" applies.
2. **Load test on the page:** not in 008.
3. **The Allure reports:** no change.
4. **Old live results:** the note when the last live run is more than 8 days older than the build, with no weekly scheduled build. The publishing workflow does not change.

## Out of scope

- Changes to the Allure reports beyond question 3.
- Charts, history or trends across runs.
- Scripts, web fonts, analytics or anything loaded from another site.
- A new domain, or any page beyond the landing page.
- Changes to what the tests check or how they count.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | The landing page shows the project block, then the live block, then the simulated block, each with its status banner, count tiles, run details, the sentence of spec 006 and a link to its report, and every rule of spec 006 on the page still holds |
| AC2 | Each row of the status table has a check example that passes, including a `timedout` run with no failure, a live run with a failed test and no failed case, and a run with nothing in it, and the status of each block is shown with a word and a symbol as well as a colour |
| AC3 | Every colour pair, light and dark, meets the contrast rule. The check example fails with a pair that does not |
| AC4 | The page has no script and its Content-Security-Policy is unchanged. A browser that opens the site built locally, and the public site after the merge, makes no request to another host and reports no policy violation |
| AC5 | The screenshots of the four examples, in light, dark and at 320 px, are shown to the owner, who accepts the design |
| AC6 | If the owner chooses question 1 as proposed: failed and inconclusive test names show in each block, at most 10, escaped, from the summary file. A run with a failure, made with a simulated fault, shows its name. A summary file without names, as written before 008, shows the counts only |
| AC7 | If the owner chooses question 4 as proposed: a build more than 8 days after the last live run shows the note, and one at 8 days or less does not, each with a check example. With the alternative of a weekly build, the publishing workflow also runs on that schedule, and still never receives the key |
| AC8 | `npm test`, the type check and the linter pass, and the pull request workflow is unchanged |
