# Security policy

This repository is a test framework for the customer support chatbot of a fictional online shop. It holds no real users, payments or personal data. The chatbot runs only on the machine of whoever starts it.

## Reporting a vulnerability

Report it privately through GitHub's form: <https://github.com/mariotama/chatbox-qa-playwright/security/advisories/new>.

Please do not report it in a public issue, a pull request or a discussion. Never include a real secret, such as an API key, in a report, even one of your own.

## Scope

In scope:

- the code in this repository: the chatbot's server and page, the tests and the scripts;
- the GitHub Actions workflows, and how they handle the Gemini key and the published results;
- the published results site, <https://mariotama.github.io/chatbox-qa-playwright/>;
- a flaw in this code shown on a local copy you started, live mode with your own key included, such as the DNS rebinding of the local server, now closed;
- a message that makes code run in the chat page.

Out of scope:

- Google Gemini, GitHub, Allure, k6, Playwright and every other dependency: report to their own maintainers;
- problems that come only from your own environment or configuration, such as your key, your `.env` file or your machine;
- anything that needs the owner's machine or accounts;
- the fictional shop data;
- the model revealing its instructions, changing role or inventing facts. The instructions are public in this repository and hold no secret, so these are test results: open a normal issue.

## Rules for testing

So that a report never costs anyone anything:

- test against a local copy that you started, in simulated mode where possible;
- never send requests to Google Gemini with a key that is not your own;
- never run load tests or automated scans against the published site; reading its pages is fine;
- never attack third-party services, prompt injection included: only this project's own chatbot.

Good-faith research that follows these rules is welcome, and the owner will take no action against the reporter.

## What to expect

This is a personal project, maintained in spare time. Reports are read within 14 days, and fixed as time allows.

If you want, you are credited in the published advisory.

## Supported versions

Only the latest `main` branch. There are no releases.
