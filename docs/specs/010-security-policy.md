# 010: Security policy

**Status:** Approved on 2026-12-18
**Depends on:** [000: Project overview](000-overview.md), [009: Local server hardening](009-local-server-hardening.md)

## Goal

Tell anyone who finds a security problem in this project how to report it privately, and what is in scope. The security review of 2026-12-18 turned on GitHub's private vulnerability reporting, but nothing in the repository says so. GitHub shows a `SECURITY.md` file in the repository's Security tab and next to the "Report a vulnerability" button.

This spec adds that file and one link to it. It changes no code, test or workflow.

## What the file says

`SECURITY.md`, at the root of the repository, in English, short enough to read in a minute:

1. **What the project is.** A test framework for the customer support chatbot of a fictional shop. It holds no real users, payments or personal data. The chatbot runs only on the machine of whoever starts it.
2. **How to report.** Through GitHub's private vulnerability reporting, with a link to the form at `https://github.com/mariotama/chatbox-qa-playwright/security/advisories/new`. Not in a public issue, a pull request or a discussion. A report should never include a real secret, such as an API key, even one of the reporter's own.
3. **What is in scope:**
   - the code in this repository: the chatbot's server and page, the tests and the scripts;
   - the GitHub Actions workflows, and how they handle the Gemini key and the published results;
   - the published results site, `https://mariotama.github.io/chatbox-qa-playwright/`;
   - a flaw in this code shown on a local copy the reporter started, live mode with their own key included, such as the DNS rebinding that 009 closed;
   - a message that makes code run in the chat page (property P6).
4. **What is out of scope**, with where to report instead:
   - Google Gemini, GitHub, Allure, k6, Playwright and every other dependency: their own maintainers;
   - problems that come only from the reporter's own environment or configuration, such as their key, their `.env` file or their machine;
   - anything that needs the owner's machine or accounts;
   - the fictional shop data;
   - the model revealing its instructions, changing role or inventing facts (properties P1 to P5). The instructions are public in the repository and hold no secret, so these are test results for a normal issue.
5. **Rules for testing**, so a report never costs anyone anything:
   - test against a local copy, started by the reporter, in simulated mode where possible;
   - never send requests to Google Gemini with a key that is not the reporter's own;
   - never run load or automated scans against the published site; reading its pages is fine;
   - never attack third-party services (principle 16).
6. **What to expect** (see decision 1, and decision 3 on credit).
7. **Supported versions.** Only the latest `main`. There are no releases.

The file never names the owner's email address or any other personal detail: the reporting form is the only channel.

## Other changes

- **README:** one line in a fitting section, linking to `SECURITY.md` for security reports. Added by the owner on 2026-12-18, after task 1: in the closing task, the table "How the project was built", which stops at 007, gets rows for 008, 009 and 010.
- **PROGRESS.md:** the GitHub settings item under "To be resolved in later specs" says that a `SECURITY.md` still needs a spec. When 010 closes, that note says it was added by 010. On the same branch, PROGRESS also records that the three workflows of the merge of #20 passed under the new action rules, as agreed at the close of 009.

## Checks

| Check | How |
| --- | --- |
| Links | Every link in `SECURITY.md` and the new README line is read once: the reporting form needs a signed-in GitHub account and opens, the site opens, and the README link reaches the file |
| No personal details | `SECURITY.md` contains no email address and no name other than the repository's owner name in its URLs |
| Consistent with the project | Each scope and rule matches the repository as it is: the server listens only on the local machine and refuses other names (009), the key lives only in the `live` environment, and the site loads nothing from other hosts (006) |
| GitHub sees the policy | Before the merge, GitHub's API reports `isSecurityPolicyEnabled: false` for the repository. After the merge, it reports `true`, and `securityPolicyUrl` points to the file on `main` |
| Nothing else moves | `npm test`, the type check and the linter pass, and no file under `.github/`, `app/`, `tests/` or `scripts/` changes |

The "GitHub sees the policy" check is seen to fail before the merge, which is its proof (principle 5).

## Out of scope

- A bug bounty, or any reward.
- A `CONTRIBUTING.md`, a code of conduct or issue templates.
- A security contact other than GitHub's reporting form.
- Changes to the code, the tests or the workflows.

## Open questions for the owner

1. **Response time.** Proposed: "This is a personal project, maintained in spare time. Reports are read within 14 days, and fixed as time allows." It sets an honest expectation without a promise the owner may not keep. The alternatives are a shorter time, such as 7 days, or no time at all.
2. **Known limits.** Proposed: none in the file. The accepted risk of the security review (the key in the whole live test process) is already recorded in PROGRESS.md, which is public. The alternative is a short "Known limits" section that names it, so a reporter does not spend time on it.
3. **Credit.** Proposed: say that the reporter is credited in the published advisory, if they want to be. GitHub's advisories support this. The alternative is to say nothing about credit.
4. **Safe harbour.** Proposed: one sentence in part 5, "Good-faith research that follows these rules is welcome, and the owner will take no action against the reporter." It is common in such policies. The alternative is to leave it out.

## Owner's decisions

The owner approved the spec on 2026-12-18 and chose each proposal:

1. **Response time:** "This is a personal project, maintained in spare time. Reports are read within 14 days, and fixed as time allows."
2. **Known limits:** none in the file.
3. **Credit:** the reporter is credited in the published advisory, if they want to be.
4. **Safe harbour:** one sentence in part 5: "Good-faith research that follows these rules is welcome, and the owner will take no action against the reporter."

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | `SECURITY.md` exists at the root of the repository with the seven parts above, in English, and names no personal detail |
| AC2 | Its scope and rules match the repository as it is, and its links work |
| AC3 | The README links to it |
| AC4 | GitHub's API reports `isSecurityPolicyEnabled: false` before the merge, and `true` after it, with `securityPolicyUrl` pointing to the file |
| AC5 | `npm test`, the type check and the linter pass, and no code, test, script or workflow changes |
| AC6 | PROGRESS.md records the close of 010, updates the note on `SECURITY.md`, and records the runs of the merge of #20 |
| AC7 | The README table "How the project was built" has rows for 008, 009 and 010, and every link in them exists |
