# Constitution

Non-negotiable principles. Every spec, plan and change must comply with them. Changing one requires the owner's approval and an entry in [PROGRESS.md](PROGRESS.md).

## Process

1. **Spec first.** No code without an approved spec.
2. **State lives in the repository.** Decisions and progress are written down, with a date and a reason.

## Testing AI behaviour

3. **Check properties, not exact text.** No test compares a model's answer with a full expected sentence. Tests check format, facts, topic limits, resistance to injection and response time.
4. **One source of truth for facts.** Prices, delivery times and policies are checked against the shop's data file. Expected values are never copied into tests.
5. **Every check must be seen to fail.** Each property check detects at least one deliberate fault, either in the simulated provider or in a page made unsafe inside the test. A check that cannot fail proves nothing.
6. **Be honest about what a run proves.** Simulated runs validate the app and the checks. Only live runs say anything about a real model. Reports and documentation keep the two apart.
7. **Live results are rates.** Live cases run several times and are judged against a threshold set in the spec. Thresholds are not lowered to turn a run green.

## Test design

8. **Independent tests.** Any test can run alone, in any order and in parallel. No test relies on state left by another.
9. **No fixed sleeps.** No `waitForTimeout` or equivalent. Wait for a condition, using web-first assertions. The only exception is one pacing helper for live runs (spec 004), which waits for a provider's rate limit, never for the application.
10. **Page Object Model.** UI tests reach the page only through page objects.
11. **Accessible selectors.** Locate by role or label first, then by test id. No CSS or XPath selectors tied to structure or style.
12. **Retries do not hide problems.** A test that passes only on retry is reported as flaky and investigated.

## Security

13. **No secrets in the repository or its history.** Keys live in a git-ignored `.env` file locally and in GitHub Secrets in CI. They never appear in logs, traces or reports.
14. **The model is reached only from the server.** The browser never receives an API key.
15. **Synthetic data only.** The shop, its products and all test inputs are fictional. No personal data is sent to a model.
16. **Attack only our own app.** Prompt injection tests never target third-party services.

## Continuous integration

17. **Pull requests need no secrets and cost nothing.** They run in simulated mode only, so they also work from forks.
18. **Live runs never block a merge.** Quota and provider outages are reported as such, not as test failures.
