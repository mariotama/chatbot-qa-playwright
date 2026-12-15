# CLAUDE.md

Working instructions for AI-assisted sessions in this repository.

## Start of every session

1. Read this file.
2. Read [docs/PROGRESS.md](docs/PROGRESS.md) for the current state and the next step.
3. Read [docs/constitution.md](docs/constitution.md) and the spec in progress.

Project state lives in the repository, not in the conversation. If the two disagree, the files win.

## The working rule

**No code is written until its spec exists and the project owner has approved it.**
"Code" includes dependencies, configuration files and workflows.

Every feature follows the same cycle:

1. Spec: `docs/specs/NNN-name.md`
2. Owner approval. Stop and wait for it.
3. Technical plan: `docs/plans/NNN.md`
4. Small tasks: `docs/tasks/NNN.md`
5. Implementation, one task at a time, one commit per task
6. Update `docs/PROGRESS.md`
7. Review

If implementation shows that the spec is wrong, stop, propose a change to the spec and wait for approval. Do not work around it in code.

## End of every session

Update `docs/PROGRESS.md` with what was done, what is pending and any new decision, including its date and reason.

## Project

A test framework for an AI chatbot. The system under test is a small customer support bot for a fictional online shop, included in this repository. See [docs/specs/000-overview.md](docs/specs/000-overview.md).

## Stack

| Area | Choice |
| --- | --- |
| Language | TypeScript, strict mode |
| Tests | Playwright Test (UI and API) |
| Load test | k6 (basic script) |
| App under test | Express, plain HTML and TypeScript |
| Model | Simulated provider by default, Google Gemini for live runs |
| CI | GitHub Actions |
| Reporting | Allure, published to GitHub Pages |

Versions are chosen in the technical plans. Do not add a dependency that an approved plan does not mention.

## Code conventions

- Code, comments, documentation and commits are in English.
- No `any`. Use `unknown` and narrow it.
- Files use `kebab-case`, classes and types `PascalCase`, functions and variables `camelCase`.
- Page objects expose user actions and locators. Assertions stay in the tests.
- Test titles describe behaviour: `refuses questions unrelated to the shop`.
- Comments explain why, not what.

## Commit conventions

- [Conventional Commits](https://www.conventionalcommits.org): `feat`, `fix`, `test`, `docs`, `ci`, `refactor`, `chore`.
- Imperative subject of at most 72 characters, for example `test: check quoted prices against the catalogue`.
- One task per commit. Each commit leaves the checks passing.
- Review the staged diff for secrets before every commit.
- Each feature is built on its own branch, `feature/NNN-name`. `main` is protected and receives changes only through a pull request whose `test` check passes.
- Pushing a feature branch needs no confirmation. Opening the pull request needs the owner's confirmation first.
