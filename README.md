*This project has been created as part of the 42 curriculum by aammisse, aboukhmi.*

# PrompTrial

## Description

PrompTrial will compare two system prompts on the same task using two independent Gemini candidate calls and a separate Judge. The planned stack is TypeScript, Express, and Next.js.

This branch currently contains the Express development environment. The health endpoint, JSON parsing, JSON error responses, and frontend CORS configuration are implemented. Candidate calls, run storage, the orchestrator, and the Judge are still pending. No real model requests or sample runs have been recorded.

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
| `GEMINI_API_KEY` | empty | Reserved for future server-side Gemini calls |
| `CANDIDATE_MODEL` | empty | Exact model ID shared by both candidates, to be chosen |
| `JUDGE_MODEL` | empty | Exact Judge model ID, to be chosen |

No Gemini key is needed to start this scaffold. Keep real credentials in `server/.env`, which Git ignores. Never use a `NEXT_PUBLIC_` variable for the API key. The SDK and model calls will be added with the candidate pipeline.

When integrating Next.js, browser requests can target `http://127.0.0.1:4000/api/...`. Set `CLIENT_ORIGIN` to the frontend's exact origin if it differs from `http://localhost:3000`. A Next.js rewrite is another integration option; no frontend configuration has been changed here.

### API boundary for the next step

Only `GET /api/health` is implemented. Unknown routes return HTTP 404 with a JSON error. Invalid JSON returns HTTP 400; bodies over 100 KB return HTTP 413.

The supplied plan proposes these run routes, which still need implementation and alignment with the frontend:

```text
POST /api/runs
Body: { "task": "...", "prompt_a": "...", "prompt_b": "..." }
Response: 202 { "run_id": "..." }

GET /api/runs/:run_id
Response: current run, candidate states, raw outputs, Judge state and reliability metadata
```

The planned Judge boundary is `judge(task, rawOutputA, rawOutputB): Promise<JudgeResult>`. Only the orchestrator calls it, with those three strings. The planned rubric gives each output integer Accuracy, Quality, and Efficiency scores from 0 to 10; the higher equal-weight total wins, with equal totals producing a tie. Randomized Judge presentation order and reverse mapping belong to the Judge integration. These behaviors are not implemented in the scaffold.

## Resources

- [Express installation](https://expressjs.com/en/starter/installing/)
- [TypeScript compiler configuration](https://www.typescriptlang.org/tsconfig/)
- [Gemini API JavaScript quickstart](https://ai.google.dev/gemini-api/docs/get-started?lang=node)
- The supplied project plan and individual role notes describe the remaining assignment requirements.

AI assistance was used to scaffold the Express TypeScript environment and draft these setup instructions. Both teammates should review and understand their code; update this disclosure as implementation progresses.
