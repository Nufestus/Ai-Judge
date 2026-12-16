*This project has been created as part of the 42 curriculum by aammisse, aboukhmi.*

# PrompTrial

## Description

PrompTrial will compare two system prompts on the same task using two independent Gemini candidate calls and a separate Judge. The planned stack is TypeScript, Express, and Next.js.

This branch contains aammisse's Express TypeScript backend: asynchronous run endpoints, input validation, in-memory run storage, two isolated Gemini candidate calls, error handling, local Docker setup, and sample recording tools. The Judge has a typed integration boundary but is not implemented or connected here. Until your teammate connects it, successful candidate outputs are preserved with a Judge configuration error and no winner. Gemini access and real candidate responses have been verified; recorded runs are in `server/samples/`.

Ownership:

- **aammisse:** Express API, candidate calls, run state, orchestrator, and provider error handling in `server/`.
- **aboukhmi:** frontend design and Judge implementation on his separate branch.

The frontend is not included in this setup. Integrate it when your teammate's branch is ready.

## Instructions

Use Node.js 22 or newer and npm. `.nvmrc` selects Node.js 22 when using nvm.

From the repository root:

```sh
cd server
npm ci
cp ../.env.example .env
npm run dev
```

The API listens on `http://127.0.0.1:4000` by default. `npm run dev` restarts it after source changes. Run commands from `server/` so dotenv reads `server/.env`.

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

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Interface the API listens on |
| `PORT` | `4000` | API port |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Allowed browser origin; no trailing slash |
| `GEMINI_API_KEY` | empty | Required for server-side Gemini candidate calls |
| `CANDIDATE_MODEL` | `gemini-3.5-flash-lite` | Exact model ID shared by both candidates |
| `JUDGE_MODEL` | empty | Reserved for the Judge module; not read yet |

Set `GEMINI_API_KEY` in `server/.env`, then restart the server. Health routes and input validation work without a key; candidate stages record `configuration_error` until a key is available. Keep credentials in `server/.env`, which Git ignores. Never use a `NEXT_PUBLIC_` variable for the API key.

The selected candidate model is **Gemini 3.5 Flash-Lite**, API ID `gemini-3.5-flash-lite`. Google lists free input/output on its [published free tier](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite#pricing). Use a free-tier project key: project eligibility and quota still apply, and paid project requests follow that project's billing. No paid model fallback or automatic model switching is configured. The Judge model is your teammate's choice.

Both candidates use temperature `1`, `maxOutputTokens: 2048`, and a 30-second timeout. SDK retries and automatic continuation are disabled, so each candidate makes one request. Each Gemini request contains only its candidate's system prompt and the shared task. Outputs are kept exactly as returned. Provider errors are converted to safe categories including `rate_limit`, `quota`, `timeout`, `network`, `authentication`, `model_unavailable`, and `provider_unavailable`; raw provider messages and credentials are not returned to the browser.

To check access and record real runs, use a second terminal in `server/`:

```sh
npm run models
npm run check:gemini
npm run sample -- examples/recursion.json
npm run sample -- examples/unicode.json
```

`models` lists available text-generation model IDs. `check:gemini` makes one short model request. `sample` calls the running API and writes the returned snapshot to `server/samples/<run_id>.json`. Each sample uses two candidate requests. Failed runs are saved honestly; the recorder never fills in outputs or Judge results. See [example inputs and fixture notes](server/examples/README.md).

When integrating Next.js, browser requests can target `http://127.0.0.1:4000/api/...`. Set `CLIENT_ORIGIN` to the frontend's exact origin if it differs from `http://localhost:3000`. A Next.js rewrite is another integration option; no frontend configuration has been changed here.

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
| `judge` | `status` (`pending`, `running`, `done`, `error`, `skipped`), `scores`, `verdict`, `winner`, `error` |
| `reliability` | `technique`, `enabled`, `presented_first` |
| `metadata` | `candidate_model`, `temperature`, `max_output_tokens`, `timeout_ms` |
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

### Backend structure and Judge integration

```text
server/src/modules/routes.ts       HTTP routes mounted at /api/runs
server/src/modules/controller.ts   Request validation and HTTP responses
server/src/modules/service.ts      Run storage, orchestration, stage updates and timeouts
server/src/modules/types.ts        Run and Judge TypeScript contracts
server/src/modules/errors.ts       Safe error categories
server/src/geminiClient.ts          Isolated Gemini requests
```

The router imports named controller functions, controllers validate with Zod `safeParse`, and `runService` handles the run lifecycle. Request and Judge return schemas are defined in `modules/types.ts`.

The Judge boundary is `judge(task, rawOutputA, rawOutputB): Promise<JudgeResult>`, defined in `modules/types.ts`. Import your teammate's Judge and pass it as the `judge` option when constructing `runService` at the bottom of `modules/service.ts`. Only the service calls the Judge, with those three strings. It never receives the candidate prompts or complete run.

The Judge must randomize presentation order, map scores and winner back to the original A/B labels, and return `scores`, `verdict`, `winner`, and `presented_first` (`candidate_a` or `candidate_b`). The service validates integer Accuracy, Quality, and Efficiency scores from 0 to 10 and checks the winner against equal-weight totals; equal totals require `tie`. Invalid data produces a Judge error and no winner.

`reliability.enabled` remains `false` and `presented_first` remains `null` until a connected Judge returns a valid result. The backend does not simulate a Judge or invent model outputs. `npm test` uses fake model responses to check HTTP validation, asynchronous polling, candidate isolation, Unicode preservation, failure handling, and the Judge boundary without spending provider credits.

The exact frontend contract and Judge connection steps are documented in [server/INTEGRATION.md](server/INTEGRATION.md). The frontend and Judge implementation remain aboukhmi's work. Full browser integration and genuine scored sample runs require that module and the frontend; they cannot be verified on this backend-only branch.

### Verification

Verified locally on 2026-12-16 with Node.js `22.22.1` and npm `9.2.0`: TypeScript checks for source, scripts and tests; 26 automated tests; production compilation; Docker image build and Compose health check; HTTP validation, body limits and CORS from the running container; and real Gemini requests. Both candidates succeeded for the recursion and Unicode inputs. Provider failure runs were also preserved. See the [recorded run index](server/samples/README.md) for the exact snapshots and their limits.

## Resources

- [Express installation](https://expressjs.com/en/starter/installing/)
- [TypeScript compiler configuration](https://www.typescriptlang.org/tsconfig/)
- [Gemini API JavaScript quickstart](https://ai.google.dev/gemini-api/docs/get-started?lang=node)
- [Selected model and pricing](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite)
- [Docker multi-stage builds](https://docs.docker.com/build/building/multi-stage/)
- The supplied project plan and individual role notes describe the remaining assignment requirements.

AI assistance was used to scaffold and implement the Express TypeScript backend, refactor its style using aammisse's Pitchmate team backend as a reference, write automated tests and provider/sample tools, add Docker configuration, and draft documentation. The Judge implementation and frontend are outside this branch's work. Both teammates should review and understand their code; update this disclosure as implementation progresses.
