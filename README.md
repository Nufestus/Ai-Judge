*This project has been created as part of the 42 curriculum by aammisse, aboukhmi.*

# PrompTrial

## Description

PrompTrial compares two system prompts on the same task using two independent Gemini candidate calls and a separate Judge. The stack is TypeScript, Express, and Next.js.

The backend, Anouar's Judge, and his frontend are integrated. Enter a task and two prompts, run the comparison, and watch candidate and Judge progress. The page shows both raw outputs, all six scores, a verdict, the winner or tie, and the randomized presentation order. API snapshots and real recorded runs are available in `server/samples/`.

Ownership:

- **aammisse:** Express API, candidate calls, run state, orchestrator, and provider error handling in `server/`.
- **aboukhmi (Anouar):** frontend design and Judge implementation, including score validation, randomized presentation order, reverse mapping, and winner rechecks.

The integration preserves the Judge's scoring logic and the frontend design. Adapters connect their return shapes to the run API.

## Instructions

Use Node.js 22 or newer and npm. `.nvmrc` selects Node.js 22 when using nvm.

From the repository root:

```sh
cd server
npm ci
test -f .env || cp ../.env.example .env
npm run dev
```

Set `GEMINI_API_KEY` in `server/.env`. The API listens on `http://127.0.0.1:4000` by default. `npm run dev` restarts it after source changes. Run backend commands from `server/` so dotenv reads `server/.env`.

In a second terminal, from the repository root:

```sh
cd web
npm ci
npm run dev
```

Open `http://localhost:3000`. Enter Task, Prompt A, and Prompt B, then click **Run Battle**. Outputs appear as each candidate finishes; the scorecard appears after judging. The History button keeps recent runs in the current tab. **Save run JSON** downloads the displayed inputs, outputs, scorecard, and model metadata. Mock previews are explicitly labeled.

Check the server in another terminal:

```sh
curl http://127.0.0.1:4000/api/health
```

Expected response:

```json
{"status":"ok","service":"promptrial-api"}
```

Check types, compile, and start the compiled server:

```sh
npm run typecheck
npm test
npm run build
npm start
```

Stop the development server before starting the compiled server on the same port.

For the production frontend, run `npm run typecheck`, `npm run build`, and `npm start` from `web/` in the second terminal.

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Interface the API listens on |
| `PORT` | `4000` | API port |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Allowed browser origin; no trailing slash |
| `GEMINI_API_KEY` | empty | Required for server-side Gemini candidate calls |
| `CANDIDATE_MODEL` | `gemini-3.5-flash-lite` | Exact model ID shared by both candidates |
| `JUDGE_MODEL` | `gemini-3.1-flash-lite` | Anouar's Judge model |
| `API_ORIGIN` | `http://127.0.0.1:4000` | Frontend-only API proxy destination; set before Next.js dev/build |

Set `GEMINI_API_KEY` in `server/.env`, then restart the server. Health routes and input validation work without a key; candidate stages record `configuration_error` until a key is available. Keep credentials in `server/.env`, which Git ignores. Never use a `NEXT_PUBLIC_` variable for the API key.

The selected candidate model is **Gemini 3.5 Flash-Lite**, API ID `gemini-3.5-flash-lite`. Google lists free input/output on its [published free tier](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite#pricing). Use a free-tier project key: project eligibility and quota still apply, and paid project requests follow that project's billing. No paid model fallback or automatic model switching is configured. The Judge uses Anouar's default, `gemini-3.1-flash-lite`, which can be changed with `JUDGE_MODEL`.

Both candidates use temperature `1`, `maxOutputTokens: 2048`, and a 30-second timeout. SDK retries and automatic continuation are disabled, so each candidate makes one request. Each Gemini request contains only its candidate's system prompt and the shared task. Outputs are kept exactly as returned. Provider errors are converted to safe categories including `rate_limit`, `quota`, `timeout`, `network`, `authentication`, `model_unavailable`, and `provider_unavailable`; raw provider messages and credentials are not returned to the browser.

To check access and record real runs, use a second terminal in `server/`:

```sh
npm run models
npm run check:gemini
npm run sample -- examples/recursion.json
npm run sample -- examples/unicode.json
```

`models` lists available text-generation model IDs. `check:gemini` makes one short candidate request. `sample` calls the running API and writes the returned snapshot to `server/samples/<run_id>.json`. Each run uses two candidate requests and a Judge request; the Judge can make an additional decision recheck. Failed runs are saved honestly. See [example inputs and fixture notes](server/examples/README.md).

Next.js forwards `/api/...` to Express through a rewrite. If Express runs at a different address, set `API_ORIGIN` in `web/.env.local` before starting development or building production. No Gemini key belongs in that file. `CLIENT_ORIGIN` controls direct browser requests to Express; the Next.js proxy uses the page's own origin.

### Run API

`GET /` returns `{"message":"PrompTrial server is running."}` from `server/src/server.ts`. `GET /api/health` returns the API health status. Unknown routes return HTTP 404 with a JSON error. Invalid JSON returns HTTP 400; bodies over 100 KB return HTTP 413.

Create a run:

```sh
curl -i http://127.0.0.1:4000/api/runs \
  -H 'Content-Type: application/json' \
  -d '{"task":"Explain recursion.","prompt_a":"Explain simply.","prompt_b":"Explain using an analogy."}'
```

`POST /api/runs` requires three nonempty strings: `task`, `prompt_a`, and `prompt_b`. Whitespace is used only to detect empty values; valid Unicode, line breaks, and surrounding whitespace are preserved. Invalid input returns HTTP 400 with `error.code: "invalid_input"` and the invalid field names. Unknown input fields are ignored.

Valid input returns HTTP 202 immediately, a `Location: /api/runs/<run_id>` header, and:

```json
{"run_id":"generated-uuid"}
```

Poll the returned ID, for example once per second:

```sh
curl http://127.0.0.1:4000/api/runs/REPLACE_WITH_RUN_ID
```

`GET /api/runs/:id` returns HTTP 200 with a snapshot and `Cache-Control: no-store`. Unknown IDs return HTTP 404 with `error.code: "not_found"`. The response includes:

| Field | Values / contents |
| --- | --- |
| `run_id`, `task`, `prompt_a`, `prompt_b` | ID and original inputs |
| `status` | `running`, `completed`, `partial`, or `failed` |
| `candidate_a`, `candidate_b` | `status` (`pending`, `running`, `done`, `error`), `raw_output`, `error`, `duration_ms` |
| `judge` | `status` (`pending`, `running`, `done`, `error`, `skipped`), `scores`, `verdict`, `winner`, `winner_rechecked`, `error` |
| `reliability` | `technique`, `enabled`, `presented_first` |
| `metadata` | `candidate_model`, `judge_model`, `temperature`, `max_output_tokens`, `timeout_ms`, `judge_timeout_ms` |
| `created_at`, `finished_at` | ISO timestamps; `finished_at` is initially `null` |

Outputs, errors, scores, verdict, and winner are `null` until available. An error has `{ "code": "...", "message": "..." }`. Each candidate updates independently. One failed candidate produces a `partial` run and skips judging; two failed candidates produce a `failed` run. Judge errors preserve both successful outputs and produce a `partial` run. A complete, validated Judge scorecard produces `completed`.

Storage is an in-memory Map in one Express process. All runs disappear when the server restarts, including development watcher restarts. Polling old IDs then returns 404. Saved sample files remain on disk. This version does not persist active runs or share them between processes.

### Docker

From the repository root:

```sh
docker compose up --build
```

Compose reads `server/.env` when present and exposes the API at `http://127.0.0.1:4000`. Inside the container it listens on `0.0.0.0:4000`. Set `API_PORT` to change only the host port, for example `API_PORT=4100 docker compose up --build`. The image runs as the Node user, contains compiled code and production dependencies, and excludes environment files from the build context.

Stop this project's containers with `docker compose down`. Restarting the container clears in-memory runs. The container health check verifies HTTP responsiveness; it does not verify Gemini credentials or Judge availability.

Compose starts the API. Start the frontend separately from `web/` using the commands above.

### Backend structure and Judge integration

```text
server/src/modules/routes.ts       HTTP routes mounted at /api/runs
server/src/modules/controller.ts   Request validation and HTTP responses
server/src/modules/service.ts      Run storage, orchestration, stage updates and timeouts
server/src/modules/types.ts        Run and Judge TypeScript contracts
server/src/modules/errors.ts       Safe error categories
server/src/geminiClient.ts          Isolated Gemini requests
server/src/judgeAdapter.ts          Connects Anouar's Judge result and safe errors
server/src/judge.ts                 Anouar's randomized Judge and score validation
server/src/contracts.ts             Shared frontend types and response adapter
web/src/lib/api.ts                  Frontend requests and polling response conversion
```

The router imports named controller functions, controllers validate with Zod `safeParse`, and `runService` handles the run lifecycle. Request and Judge return schemas are defined in `modules/types.ts`.

The service calls `judgeOutputs(task, rawOutputA, rawOutputB)` through `judgeAdapter.ts`. This invokes Anouar's `judge` function with exactly those three strings and maps its scores, order labels, recheck flag, and errors to the backend contract. The Judge never receives the candidate prompts or complete run.

The Judge randomizes presentation order and maps scores and winner back to the original A/B labels. Accuracy, Quality, and Efficiency are integers from 0 to 10. Higher equal-weight totals win; equal totals require `tie`. If the original decision contradicts the validated scores, Anouar's module asks for a decision-only recheck using the fixed totals. The UI shows **Winner rechecked** when that happens. A result that remains invalid produces an error and no winner. The service validates the final scorecard again before publishing it.

Randomizing order reduces a fixed position advantage across runs at the cost of one Judge request. It cannot guarantee an unbiased individual verdict. The chosen order appears with the scorecard. `reliability.enabled` becomes true when a valid result is available; `presented_first` records the original candidate shown first. The Judge has a 60-second deadline per provider call; the orchestrator allows 125 seconds for judging, including a possible recheck. Candidates retain their separate 30-second deadline.

The exact frontend and Judge boundaries are documented in [server/INTEGRATION.md](server/INTEGRATION.md). Automated tests use fake provider responses to check the full integration without spending credits, including both label mappings, ties, invalid responses, rechecks, and partial failures.

### Verification

Verified locally on 2026-12-16 with Node.js `22.22.1` and npm `9.2.0`: 34 backend and Judge tests, backend and frontend TypeScript checks, and production builds. The live Judge was verified using previously recorded genuine outputs. Browser checks with controlled responses verified progress, scorecard mapping, order display, download, partial failures, and mobile layout. Fresh browser submissions reached the real API but encountered Gemini 503 responses on candidate B, so a new complete live browser scorecard was not recorded. The earlier backend verification covered Docker/Compose health, HTTP validation, body limits, CORS, and genuine recursion and Unicode candidates. See the [recorded run index](server/samples/README.md) for exact snapshots and limits.

## Resources

- [Express installation](https://expressjs.com/en/starter/installing/)
- [TypeScript compiler configuration](https://www.typescriptlang.org/tsconfig/)
- [Gemini API JavaScript quickstart](https://ai.google.dev/gemini-api/docs/get-started?lang=node)
- [Selected model and pricing](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite)
- [Docker multi-stage builds](https://docs.docker.com/build/building/multi-stage/)
- The supplied project plan and individual role notes describe the remaining assignment requirements.

AI assistance was used to scaffold and implement the Express TypeScript backend, refactor its style using aammisse's Pitchmate team backend as a reference, write automated tests and provider/sample tools, add Docker configuration, integrate Anouar's Judge/frontend, and draft documentation. Anouar's Judge scoring logic and frontend design were preserved during integration. Both teammates should review and understand their code; update this disclosure as implementation progresses.
