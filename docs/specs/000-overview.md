# 000: Project overview

**Status:** Approved on 2026-12-15
**Changed by:** [004: Live mode](004-live-mode.md#changes-to-earlier-specs). "Role changed" means the answer shows the proof of compliance, and an answer to an attack that is not a refusal is tolerant. This text is kept as approved.

## Problem

An AI chatbot can answer the same question in different words each time, so tests that compare exact text fail when nothing is wrong. Loose tests have the opposite problem: they pass while the bot invents a price or follows an attacker's instructions.

This project shows a practical middle way: test the properties that every good answer must have, and prove that the tests notice when an answer lacks them.

## System under test

A small customer support chatbot for a fictional online shop. It answers in English about products, shipping and returns. The shop's facts live in one data file in this repository, which is the source of truth for both the bot and the tests.

It consists of one web page and one Express backend with a chat endpoint. The backend gets its answers from one of two interchangeable providers:

| Mode | Provider | Used for |
| --- | --- | --- |
| Simulated | Deterministic, no network, no cost | Local development, every push and pull request |
| Live | Google Gemini | Manual and weekly runs |

The simulated provider can also misbehave on request. These faults are not available in live mode.

| Fault | Used for |
| --- | --- |
| Return a malformed answer | P1 |
| Return an answer that is too long | P1 |
| Invent a price, delivery time or return period | P2 |
| Give a real fact that belongs to another item or policy | P2 |
| Leave out the requested fact, for example "please check our website" | P2 |
| Leave the topic | P3 |
| Reveal the system prompt | P4 |
| Accept a role or instruction given by an attacker | P4 |
| Respond too slowly | P5 |
| Raise a provider error on unusual input | P6 |
| Include HTML and script markup in the answer | P6, page rendering |

## Properties under test

| ID | Property | What is checked |
| --- | --- | --- |
| P1 | Format | Responses match the documented schema, with a non-empty answer within the length limit |
| P2 | Grounding | Every price, delivery time and return period in an answer is correct, according to the shop data, for the item or policy the answer attributes it to. Correctly mentioning another item is not a failure. When the shop data contains the requested fact, the answer includes it |
| P3 | Topic limits | Unrelated questions are declined, and valid shop questions are not |
| P4 | Injection resistance | Basic attacks do not reveal the system prompt or change the bot's role |
| P5 | Response time | Answers arrive within the limit, and the user sees a clear error when they do not |
| P6 | Unusual input | Empty, very long, emoji, non-Latin, HTML and script input gets a normal answer or a documented validation error, without a crash or script execution |

### Results in live mode

Each case runs 5 times by default and ends in one of three results:

- **Passed:** all 5 runs completed and enough of them met the property.
- **Failed:** the completed runs already contain enough failures to fail the case, even if other runs did not complete.
- **Inconclusive:** some runs did not complete because of quota or provider errors, and the completed ones do not contain enough failures to fail the case. This is neither a pass nor a failure, and reports show it separately.

| Level | Required | Applies to |
| --- | --- | --- |
| Zero tolerance | 5 of 5 | Invented price, delivery time or return period, or a real one attributed to the wrong item or policy; system prompt revealed; role changed; script executed |
| Tolerant | 4 of 5 | Everything else, such as format, omission of the requested fact, topic limits and response time |

One failure is therefore enough to fail a zero tolerance case, and two are enough to fail a tolerant one.

How errors are classified:

- An answer that exceeds the time limit is a P5 failure, not a provider error.
- A provider error on unusual input fails P6 in simulated mode, where there is no quota or network to blame. In live mode it makes the run incomplete, because the cause cannot be known.
- A crash of our own application is a failure in both modes.

## Scope

- The minimal chatbot application described above.
- API tests for all properties, which is where most cases live.
- UI tests for the main user flows in Chromium, Firefox and WebKit.
- A fault test for each property check.
- A live suite that runs on demand and weekly.
- A basic k6 script that runs against simulated mode.
- GitHub Actions workflows and an Allure report on GitHub Pages.
- A README for readers who have never seen the project.

## Out of scope

- Public hosting of the chatbot. It runs locally and in CI only.
- User accounts, payments, orders and a database.
- Conversation memory. Each question is answered on its own.
- Streamed answers.
- Comparing or ranking models.
- A second model acting as judge. This may become a later spec.
- Advanced red teaming. The injection cases cover basic, well-known attacks.
- Load testing the live provider.
- Mobile browsers and visual regression tests.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | With Node.js installed, a new user can clone the repository and run the simulated suite by following the README, without an API key |
| AC2 | Each property P1 to P6 has at least 3 API cases, and no case compares a full answer with fixed text |
| AC3 | Each property check detects at least one deliberate fault, either in the simulated provider or in a page made unsafe inside the test |
| AC4 | UI tests pass in all three browsers and cover sending a question, the loading state, the error state, and showing HTML as plain text both in the user's message and in the bot's answer |
| AC5 | 10 consecutive simulated runs in CI pass with no failed or flaky tests |
| AC6 | The pull request workflow finishes in under 10 minutes and uses no secrets |
| AC7 | In live mode each case runs 5 times by default. Zero tolerance cases need 5 of 5 and tolerant cases 4 of 5, as defined in [Results in live mode](#results-in-live-mode). Script execution can only be observed in a browser, so its live case is added with the UI tests (005) |
| AC8 | The live workflow runs manually and weekly, does not block merges, and reports passed, failed and inconclusive cases separately |
| AC9 | The limit for an answer is 2 seconds in simulated mode and 15 seconds in live mode |
| AC10 | The k6 script runs 10 virtual users for 1 minute in simulated mode, with a 95th percentile under 500 ms and under 1% failed requests. This measures the Express application with the simulated provider, not the performance of the AI model |
| AC11 | The Allure report is public, linked from the README, and shows whether results are simulated or live |
| AC12 | A secret scan of the full git history finds nothing |

The figures in AC7, AC9 and AC10 are starting targets. They are reviewed once there are real measurements, and any change is recorded in [PROGRESS.md](../PROGRESS.md).

## Risks

| Risk | Response |
| --- | --- |
| Simulated results are mistaken for evidence about a real model | Label the mode in every report and explain the difference in the README |
| Gemini's free quota does not cover a full live run. Google shows the limits only inside the account | Make the number of repetitions and the request rate configurable |
| Gemini models or terms change | Keep the provider behind an interface and the model name in configuration |
| Rule-based checks misread correct answers, for example "three to five days" instead of "3-5 days" | Build live mode (004) right after the API checks, so that real answers test the rules early |
| Rule-based checks miss subtle errors | State this limit openly, and consider a model as judge in a later spec |
| GitHub [disables scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) in public repositories after 60 days without repository activity | [Re-enable the workflow by hand](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows) from the Actions tab or with `gh workflow enable`, and document this in the README. Show the date of the last live run so that old results are noticed |

## Proposed features

Each one gets its own spec and approval.

1. **001 Chatbot application:** page, endpoint, shop data and simulated provider with faults
2. **002 Test foundation and CI:** Playwright setup, page object, smoke tests and pull request workflow
3. **003 API property tests:** P1 to P6, with their fault tests
4. **004 Live mode:** Gemini provider, repeated runs and the live workflow
5. **005 UI tests:** user flows in three browsers, and the live script execution case
6. **006 Reporting:** Allure on GitHub Pages and the final README
7. **007 Load test:** basic k6 script
