# Chatbox QA with Playwright

A test framework for an AI chatbot. The system under test is a small customer support bot for Larkfield, a fictional online shop. The bot is included in this repository.

The framework is being built in stages. Right now only the chatbot application exists. The tests, the live model and the reports come in later features. See the [project overview](docs/specs/000-overview.md) for the plan and [PROGRESS.md](docs/PROGRESS.md) for the current state.

## Requirements

Node.js 26.15.0 or later. No API key is needed.

## Install and start

```bash
npm ci
npm start
```

Then open <http://127.0.0.1:3000>. The server listens only on the local machine. `PORT` changes the port.

On Windows PowerShell, use `npm.cmd` instead of `npm`, because PowerShell blocks the `npm` script by default.

## Simulated and live mode

`CHAT_PROVIDER` chooses who answers, and it is fixed when the server starts:

| Mode | What answers | Status |
| --- | --- | --- |
| `simulated` (default) | A deterministic provider with no network. It can misbehave on request, so the checks can be proved to fail | Available |
| `live` | Google Gemini | Not built yet. The server refuses to start with it |

A simulated run validates the application and the checks. Only a live run says anything about a real model.

## Why only the page is compiled

Node.js runs the server's TypeScript directly, so the server needs no build step. The page runs in a browser, which cannot do that, so `npm start` compiles it into `dist/` first. `npm run typecheck` checks both.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Installs the exact versions |
| `npm start` | Compiles the page, then starts the server |
| `npm run build` | Compiles the page only |
| `npm run typecheck` | Checks the types of the server and the page |
