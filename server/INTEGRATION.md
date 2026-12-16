# Backend integration

aammisse owns the API, candidate calls, and orchestrator. aboukhmi (Anouar) owns the frontend and Judge. Both parts are integrated; run the API from `server/` and Next.js from `web/`.

## Frontend requests

Send a JSON object to `POST http://127.0.0.1:4000/api/runs`:

```json
{
    "task": "Explain recursion.",
    "prompt_a": "Explain simply.",
    "prompt_b": "Explain with an analogy."
}
```

A valid submission returns HTTP 202 with `{ "run_id": "<uuid>" }`. Poll `GET /api/runs/<uuid>` about once a second until `status` is `completed`, `partial`, or `failed`. Cancel the polling timer when starting another run or leaving the page. A 404 means the ID is unknown or the backend restarted.

Render `candidate_a` and `candidate_b` independently. Each has a status, `raw_output`, `error`, and `duration_ms`. Preserve line breaks and Unicode when displaying outputs. Judge `scores`, `verdict`, and `winner` remain null until a valid result is available. The full synthetic response fixture is in [examples/run.partial.json](examples/run.partial.json).

The frontend proxies `/api` to `API_ORIGIN`, which defaults to `http://127.0.0.1:4000`. Set it before Next.js dev/build when using another API address. The default allowed origin for direct browser calls to Express is `http://localhost:3000`; change `CLIENT_ORIGIN` in `server/.env` when needed. The Gemini key stays on Express.

`web/src/lib/api.ts` uses `toFrontendRun` from `src/contracts.ts` to adapt API snapshots to the UI's `a`, `b`, and `judge` stages with `result` fields. API `completed` becomes UI `done`; API `partial` and `failed` become UI `error`. Skipped judging is displayed as a Judge error without discarding successful candidate output. Model metadata and reliability details remain available in downloaded JSON.

## Judge connection

The `Judge` and `JudgeResult` types are exported by `src/modules/types.ts`. The function signature is:

```ts
judge(task: string, rawOutputA: string, rawOutputB: string): Promise<JudgeResult>
```

`src/judgeAdapter.ts` invokes Anouar's `judge` function from `src/judge.ts`. His result uses `a`/`b` score fields and `presented_first: "a" | "b"`. The adapter converts it to the service contract:

```ts
interface JudgeResult {
    scores: {
        a: { accuracy: number; quality: number; efficiency: number };
        b: { accuracy: number; quality: number; efficiency: number };
    };
    verdict: string;
    winner: "a" | "b" | "tie";
    presented_first: "candidate_a" | "candidate_b";
    winner_rechecked?: true;
}
```

The scores are integers from 0 to 10. Higher totals win; equal totals require `tie`. Randomization and reverse label mapping remain inside Anouar's Judge module. Its prompt is in `judgePrompt.ts`; its JSON provider client and safe error class are in `gemini.ts`. The adapter translates those safe error categories to the API's error codes.

The default `runService` is configured with `judge: judgeOutputs`. The only Judge invocation is inside the service and passes exactly the three allowed strings. The orchestrator checks the final scorecard before publishing it. No prompts or full run object reach the Judge.

The module uses `JUDGE_MODEL`, defaulting to `gemini-3.1-flash-lite`. Each provider call has a 60-second deadline; the orchestrator allows 125 seconds for the stage because a contradictory decision can trigger a decision-only recheck. The six scores are retained during the recheck. `judge.winner_rechecked` records whether this occurred, and the frontend displays it. Candidate deadlines remain 30 seconds.

On success, the API is `completed`, `judge.status` is `done`, and reliability includes the original candidate presented first. On failure, both successful outputs remain visible and the run is `partial`. Earlier sample files showing an unconnected Judge are historical records, not the default behavior of this integration.

## Demo storage and verification

Runs are stored in one process-local Map. Restarting Express clears them. Use one API process for the demo; multiple workers do not share run state.

From `server/`, run `npm run typecheck`, `npm test`, and `npm run build`. The 34 tests include Anouar's Judge tests and integration tests for the actual Judge function, both response adapters, rechecks, and failure categories using fake provider responses. From `web/`, run `npm run typecheck` and `npm run build`. Real access is checked separately with your project key; record full runs using `npm run sample` as described in [examples/README.md](examples/README.md).
