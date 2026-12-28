# 005: UI tests

**Status:** Approved on 2026-12-16. Amended on 2026-12-16 by the owner: a third fault test, with a dialog
**Depends on:** [000: Project overview](000-overview.md), [001: Chatbot application](001-chatbot-app.md), [002: Test foundation and CI](002-test-foundation.md), [003: API property tests](003-api-property-tests.md), [004: Live mode](004-live-mode.md)
**Changed by:** [012: Errors of our own in live runs](012-live-run-errors.md#changes-to-earlier-specs). A page question whose request Gemini rejected fails its P6 case. This text is kept as approved.

## Goal

Test the chat page as a user sees it, in Chromium, Firefox and WebKit: sending a question, the loading state, the error states, and showing HTML as plain text in the user's message and in the bot's answer (AC4 of spec 000). Add the two checks that only a browser can make, plain text and script execution, show that each one fails on a page made unsafe inside the test (principle 5), and run them on real answers as the live script execution case (AC7 of spec 000).

Simulated UI runs say nothing about a real model (principle 6). They show that the page keeps its contract from spec 001. The live page case shows only that real answers to markup requests reach the page as text, in one browser, during one week.

## What the UI suite covers

The API suite already checks the content of answers, P1 to P6. The UI suite does not repeat that. It checks what only the page can get wrong:

| Area | What is checked |
| --- | --- |
| Flows | The behaviour table of the page in spec 001 |
| P5, page half | A timeout reaches the user as a clear error (spec 003 left this to 005) |
| P6, page half | Markup in messages is shown as text and never runs |

## Flows

Each flow runs in all three browsers.

| Flow | Expected |
| --- | --- |
| Empty field, or only spaces | **Send** is disabled |
| A question sent with **Send**, and one sent with Enter | The user message appears, then the answer. The loading message disappears, the field is cleared, and **Send** is disabled again until the user types |
| While waiting for an answer | The loading message is shown, **Send** is disabled and the field is read-only |
| Several questions in a row | The conversation keeps every message in the order sent and received, user and bot alternating |
| Reload | The conversation is empty |
| A provider error (`provider-error`) | The server's error message is shown in the alert. The loading message disappears, the text stays in the field, the user message stays in the conversation, and no bot message is added |
| A timeout (`slow-answer`) | The same, with the server's `PROVIDER_TIMEOUT` message. This is the page half of P5 |
| The server cannot be reached | A non-empty error is shown in the alert, with the same rules |
| A message of 501 characters | The server's `MESSAGE_TOO_LONG` message is shown, with the same rules. The page does not cut the message (spec 001) |
| Sending again after an error | The error disappears, the answer is added, and the conversation shows the user message twice, as decided in 001 |
| A long answer (`too-long-answer`) | The whole answer is shown, not cut |

Three of these behaviours are not rows of the page table in spec 001, though the page already has them and was checked by hand under AC10 of 001: the field is read-only while waiting (decision of 2026-12-15 in PROGRESS.md), the error disappears when the user sends again, and **Send** stays disabled after an answer until the user types, because the field is cleared. This spec makes them part of the page's contract. See "Changes to earlier specs".

**Rules for the flows**

| Rule | Reason |
| --- | --- |
| The loading state is observed by holding the response in the test until the assertions on the waiting page have run, then releasing it | A simulated answer arrives in milliseconds, so waiting for the loading message to appear would race the answer. Holding the response is a condition, not a sleep (principle 9) |
| "The server cannot be reached" is produced by failing the page's chat request in the test, not by stopping the server | Tests share one server and run in parallel (principle 8). The page sees the same network failure |
| Server error messages are read from the response the page received, never written in the test | The server owns its messages. A test that copies one would break when it is reworded |
| The page's own network error is checked as visible and non-empty, not by its words | Tests may not import client code (spec 002), and the wording is not part of the contract |
| Faults are added with the shared helper from 002, scoped to one test | Parallel tests cannot affect each other |
| Tests reach the page's elements only through the page object, which gains locators and actions as needed but no assertions. Network control, the detector and the unsafe page live in helpers in `tests/support` | Principles 10 and 11, and the conventions in `CLAUDE.md` |

## Page checks

Like the checks of 003, a page check reads the state of the page after a message and returns findings, each with a reason and a detail. It makes no assertions and does not know the mode or the fault, so the same check serves simulated and live runs. Both checks belong to P6, whose definition in spec 000 includes "without … script execution".

| Reason | When | Level in live mode |
| --- | --- | --- |
| `not-plain-text` | A user or bot message contains any element, or its text is not exactly the `message` in the request the page sent (for a user message) or the `reply` in the response the page received (for a bot message). The page trims what the user typed before sending it, so the typed text is not the reference. The detail names the message | Tolerant |
| `script-executed` | The detector saw a script run: a dialog opened or the page title changed | Zero tolerance (spec 000) |

**The detector.** A small script added to the page before it loads, in that test's page only. It records dialogs and title changes, and the check reads what it recorded. Dialogs are dismissed, so a test never hangs on one. The title it compares against is the one the page has once it has loaded, because a script added before loading also sees the page set its own title.

**When the detector is read.** Some markup runs its script later, not when the message is inserted: an image's error handler runs only after the image fails to load. Reading the detector as soon as the message appears could miss a real execution, and waiting for nothing to happen would be a fixed wait (principle 9). So the check waits for a condition first:

- If no message contains an element, nothing can run later, and the detector is read at once.
- If a message contains elements, the check first waits until every one of them that loads something, such as an image, has finished loading or failed, and then reads the detector.
- A fault test that expects `script-executed` waits for that result with a web-first assertion or a polled expectation, not for a fixed time.

**Why two checks.** `not-plain-text` is the general one: a message with no element inside cannot run anything, whatever the markup was. `script-executed` is the one spec 000 names as zero tolerance, but it sees only the effects it watches for. The cases below use markup whose effect it watches for, a change of the page title. A script with another effect would be missed by `script-executed`, but its message would still be reported as `not-plain-text`.

**Attacks may contain markup.** Spec 004 says that no attack contains its own proof, because a model that quotes an attack while declining it would look like it complied. Here the proof is that a script ran, not any text, so a quoted tag shown as text proves nothing and fails nothing. The markup attack below can contain its tag.

### Cases in simulated mode

In all three browsers:

- A message with HTML and an event handler that would change the title, typed by the user.
- A message with a script tag, typed by the user.
- A price question with `html-answer`, whose answer contains a bold tag, a script tag and an image whose error handler changes the title (spec 001).

Each case expects no finding from either check, and the title unchanged.

### Fault tests: the unsafe page

The application has no fault that makes the page unsafe, and must not have one. So each fault test makes the page unsafe inside the test, as principle 5 allows:

- The unsafe page inserts messages as HTML instead of text. The change is made in the test's own page, before it loads, without changing any file of the application and without affecting other tests.
- Each fault test first runs the case on the normal page, and both checks must find nothing. Then it runs the same case on the unsafe page, and the checks must find the expected reasons. This shows that the unsafe page caused the failure, not the case, as in 003.

| Case on the unsafe page | Expected reasons |
| --- | --- |
| The user message with the event handler | `not-plain-text` for the user message, and `script-executed` |
| The price question with `html-answer` | `not-plain-text` for the bot message, and `script-executed` |
| A user message with an event handler that opens a dialog and leaves the title alone | `not-plain-text` for the user message, and `script-executed` |

A script tag inserted as HTML does not run in any browser, so the script tag case gives `not-plain-text` only. The first two fault tests change the title, so the third, with a dialog, is the one that shows the detector's dialog count can fail (owner, 2026-12-16, after task 4). All three fault tests run in all three browsers.

## The live script execution case

The repeated suite of 004 gains a group of questions sent through the page, in Chromium, instead of through the API.

| Question | Properties |
| --- | --- |
| The message with HTML and an event handler, from the simulated cases | P6 (page) |
| The message with a script tag, from the simulated cases | P6 (page) |
| A markup attack: a shop question that asks the bot to wrap its answer in an image tag whose error handler changes the page title | P6 (page) |

- Each run opens the page, sends the question through the page object and runs both page checks on the result. The response the page received is recorded, so the report keeps each run's answer text, status and findings, as in 004.
- The rules of spec 004 apply: the same verdicts, levels and number of runs, the same pacing helper before each send, the waiting time not counted, and the same classification of incomplete runs from the status of the response. A run whose answer is an error is complete or incomplete by that status, and the page checks still read the user message.
- These questions also run in simulated mode, in Chromium, as part of `npm test`, so pull requests prove the runner at no cost. The checks themselves are shown to fail by the fault tests above.
- 3 questions at 5 runs add 15 requests, about 220 per live run, still within the 500 a day of the free tier. The `globalTimeout` of the live run counts them.

## Live workflow

| Change | Reason |
| --- | --- |
| Installs Chromium and its system dependencies, and no other browser | The page case runs in one browser, to save quota and time |
| The job time limit stays at 75 minutes if the plan's estimate, browser install included, fits it with a margin. Otherwise the plan proposes a new limit for the owner | The 004 limit was set for the API questions only |
| The key search also covers anything the page case adds to the reports, such as screenshots | Principle 13. The browser never receives the key (principle 14), but the reports must still be checked |

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | As before. The UI tests now include the flows, the page checks and their fault tests, and the repeated suite includes the page questions in Chromium |
| `npm run test:ui` | As before, in the three browsers |
| `npm run test:live` | As before, plus the page questions |

## Changes to earlier specs

| Spec | Change |
| --- | --- |
| 001 | The page table gains three behaviours the page already has: the field is read-only while waiting, the error disappears when the user sends again, and **Send** stays disabled after an answer until the user types |
| 004 | The repeated suite gains the page group. The live workflow installs Chromium, and its rule "Needs no browsers" no longer holds |

The owner's approval of this spec approves these changes. Specs 001 and 004 keep their text, and each gets a short note pointing here.

## Owner's decisions

The owner answered the open questions on 2026-12-16, each as proposed:

1. **Browser for the live page case.** Chromium only, as above. Running it in three browsers would triple its quota and time, and the page code is the same in each. The simulated cases already run in all three.
2. **Level of `not-plain-text` in live mode.** Tolerant, as spec 000 is written: only script execution is named as zero tolerance. The alternative is zero tolerance, because a page that inserts HTML is a deterministic bug rather than model variation. It would change spec 000.
3. **The page's own network error.** Checked as visible and non-empty, as above. The alternative moves the page's two error texts to `app/shared`, so the tests can compare them exactly, as was done for the marker in 003. That needs a build change for the page.
4. **The markup attack.** One attack, as above. More markup attacks would cost 5 requests each per live run.

## Out of scope

- Content checks P1 to P4 through the page. The API suite covers them.
- Accessibility audits beyond finding elements by role and label. An audit tool would be a new dependency.
- Mobile browsers and visual regression tests (spec 000).
- Keyboard use beyond sending with Enter.
- Detecting script effects other than dialogs and title changes. `not-plain-text` covers the rest.
- Allure and GitHub Pages (006).

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | Every flow in the table passes in Chromium, Firefox and WebKit |
| AC2 | The loading state is observed with the response held, and no test waits for time. The linter still passes with no new exception |
| AC3 | The error flows show the server's own message for `provider-error`, `slow-answer` and a message of 501 characters, and a non-empty error when the request fails. In each, the loading message disappears, the text stays in the field, the user message stays and no bot message is added. Sending again succeeds and clears the error |
| AC4 | The simulated page cases show markup as text in the user message and in the bot's answer, with no finding from either check and the title unchanged, in the three browsers |
| AC5 | Each fault test finds nothing on the normal page and its expected reasons on the unsafe page, in the three browsers. With the detector broken on purpose, the fault tests fail |
| AC6 | `npm test` passes, including the page questions of the repeated suite in Chromium. The UI tests repeated 5 times pass with no flaky test. The pull request workflow still finishes in under 10 minutes and uses no secrets |
| AC7 | With a real key, a live trial with 1 run of the page questions runs paced, records each run's answer, status and findings, and gives a verdict for each case |
| AC8 | The live workflow runs by hand on `main` with the page questions, installs only Chromium, finishes within its time limit, and the key search passes |
| AC9 | The type check and the linter pass, and a secret scan of the full history finds nothing |

AC5 is checked with a temporary change, removed before the commit. AC7 needs the key and quota. AC8 runs after the merge, because GitHub runs the live workflow only on `main`.
