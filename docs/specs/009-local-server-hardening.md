# 009: Local server hardening

**Status:** Approved on 2026-12-18
**Depends on:** [001: Chatbot app](001-chatbot-app.md), [005: UI tests](005-ui-tests.md)

## Goal

Close two gaps found in the security review of 2026-12-18:

1. **DNS rebinding.** The server listens only on `127.0.0.1`, but it accepts any `Host` header. A web page that the owner visits while the server runs could point a name it controls at `127.0.0.1` and then call the server as its own origin. In live mode it could spend the Gemini quota and read the answers. It could never read the key, which stays in the server.
2. **Security headers.** The server sends none. Two of them protect the page without changing what the tests measure: one stops the browser from guessing the type of a file, and one stops another site from framing the page.

The risk is low: it needs live mode started by hand, a malicious page visited at that moment, and the port known to that page. Recent Chrome asks before a public page reaches the local network, but Firefox and Safari do not. Both fixes are small and can be checked, which is why they are worth doing.

## What changes

### Only local names are accepted

Every request, to the API or to the page, is accepted only when the host name in its `Host` header is exactly `127.0.0.1` or `localhost`, in any letter case. The whole name is compared, never a prefix. The port in the header is not checked: a rebinding attack needs a name of its own, and in the tests the system chooses the port.

Any other request that reaches the application, including an HTTP/1.0 request without a `Host` header, gets status 403 and the error body of spec 001:

| Input | Status | Code | Message |
| --- | --- | --- | --- |
| `Host` is not `127.0.0.1` or `localhost` | 403 | `FORBIDDEN_HOST` | "Open the chat at http://127.0.0.1 or http://localhost." |

The check runs before anything else, so such a request never reaches the provider and spends no quota. The message names no value from the request.

`[::1]` is not accepted, because the server does not listen on it.

Node.js itself answers an HTTP/1.1 request without `Host` with status 400 and an empty body, before the application sees it. That is also a refusal, and it stays as it is.

### Two security headers

Every response the application sends, for the API and for the page and its files, error responses included, carries the headers below. A path that is neither an API route nor a file of the page is answered by the application itself, so its 404 carries them too. Responses that Node.js sends on its own for a request it cannot parse never reach the application, and are not covered.

| Header | Value | Why |
| --- | --- | --- |
| `X-Content-Type-Options` | `nosniff` | The browser uses the declared type of each file and never guesses one |
| `Content-Security-Policy` | `frame-ancestors 'none'` | No other site can show the page in a frame |

**What stays as it is.** The decision of 2026-12-15, "No content security policy in the application", holds for everything that controls scripts, styles or what the page may load. The protection under test is that the page inserts text, not HTML. A policy that blocked scripts could hide a failure of P6. The policy above has only `frame-ancestors`, which says nothing about scripts, so a script injected into the page still runs, and the P6 checks can still fail.

No other header is added. Spec 001's rule that the server listens only on the local machine stays as it is.

## Changes to earlier specs

- **001, API:** the table of validation errors gains `FORBIDDEN_HOST`, and `ErrorCode` in `app/shared/api-contract.ts` gains it too.
- **001, Out of scope:** "Security headers such as a content security policy" becomes "A content security policy that controls scripts, styles or loads. The protection under test is that the page inserts text, not HTML". The two headers of this spec are in scope.
- **Decisions in PROGRESS.md:** the decision of 2026-12-15 is kept. A new entry records the two headers and why they do not touch it.

## Checks

| Check | How |
| --- | --- |
| Local names pass | A request to the health endpoint, the chat endpoint and the page, with `Host` set to `127.0.0.1:<port>` and to `localhost:<port>`, gets its usual answer |
| Other names are refused | The same requests with `Host: rebind.example:<port>`, with names that only start like a local one, such as `localhost.example` and `127.0.0.1.rebind.example`, each with and without a port, with a malformed `Host` such as `localhost:3000@evil.example`, and an HTTP/1.0 request without `Host` get 403 `FORBIDDEN_HOST`. `LOCALHOST:<port>` is accepted. A refused chat request with the `slow-answer` fault answers at once, so it never reached the provider |
| The headers | Both headers are on the page, its script, the health endpoint, a chat answer, a 400 error, a 404 of the API, a 404 of a page path such as `/missing.html`, and a 403 |
| P6 can still fail | The existing fault tests of 005, which show a script running on a page made unsafe inside the test, still detect it with the new headers. The browser reports no policy violation on the normal page |
| Seen to fail | With the host check removed, the refusal checks fail. With either header removed, its check fails |
| Nothing else moves | `npm test`, the type check, the linter and the load test pass, and the pull request workflow is unchanged |

## Out of scope

- Any content security policy beyond `frame-ancestors`, for the decision above.
- The key in the whole live test process: recorded as an accepted risk in PROGRESS.md.
- GitHub settings and a `SECURITY.md`: recorded as pending for the owner.
- Rate limiting, authentication, and listening on other addresses.
- The published site, which already has its own policy (spec 006).

## Open questions for the owner

1. **The status for a refused host.** Proposed: 403 with `FORBIDDEN_HOST`, in the error body of 001, so the client and the tests read it like every other error. The alternative is 421 "Misdirected Request", which is the precise HTTP meaning but less known.
2. **`localhost`.** Proposed: accepted, because browsers and tools often use it for this machine. The alternative is `127.0.0.1` only, which is stricter, but someone who opens `http://localhost:3000` would get an error.
3. **Framing.** Proposed: `frame-ancestors 'none'` in a Content-Security-Policy header, the current standard. The alternative, or an addition, is `X-Frame-Options: DENY`, which older browsers read too.

## Owner's decisions

The owner approved the spec on 2026-12-18 and chose each proposal:

1. **Status for a refused host:** 403 with `FORBIDDEN_HOST`.
2. **`localhost`:** accepted, with `127.0.0.1`.
3. **Framing:** `frame-ancestors 'none'` only, without `X-Frame-Options`.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC1 | Requests with a `Host` of `127.0.0.1` or `localhost`, with any port, get their usual answer |
| AC2 | Requests with any other `Host`, and HTTP/1.0 requests without one, get 403 `FORBIDDEN_HOST` with the error body of 001, before any provider is called |
| AC3 | Every response the application sends carries `X-Content-Type-Options: nosniff` and `Content-Security-Policy: frame-ancestors 'none'`, error responses included, the 404 of a page path too |
| AC4 | The P6 fault tests still detect a script that runs, and the normal page reports no policy violation |
| AC5 | Each new check is seen to fail: without the host check, and without each header |
| AC6 | `npm test`, the type check, the linter and `npm run test:load` pass, and the pull request workflow is unchanged |
| AC7 | Spec 001 and PROGRESS.md record the changes above, and the decision of 2026-12-15 is kept |
