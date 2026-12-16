# Backend integration

aammisse owns the API, candidate calls, and orchestrator. aboukhmi owns the frontend and Judge. The backend is on `backend-endpoints`; no frontend branch is required to run it.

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

The default allowed browser origin is `http://localhost:3000`. Set `CLIENT_ORIGIN` in `server/.env` to match the frontend's exact origin. Alternatively, proxy `/api` through a Next.js rewrite. The Gemini key stays on Express; the frontend does not need it.

## Judge connection

The `Judge` and `JudgeResult` types are exported by `src/modules/types.ts`. The function signature is:

```ts
judge(task: string, rawOutputA: string, rawOutputB: string): Promise<JudgeResult>
```

The Judge implementation must return scores and a winner already mapped back to the original candidates, together with the original candidate presented first:

```ts
interface JudgeResult {
    scores: {
        a: { accuracy: number; quality: number; efficiency: number };
        b: { accuracy: number; quality: number; efficiency: number };
    };
    verdict: string;
    winner: "a" | "b" | "tie";
    presented_first: "candidate_a" | "candidate_b";
}
```

The scores are integers from 0 to 10. Higher totals win; equal totals require `tie`. Randomization and the reverse label mapping belong inside the Judge module. No Judge prompt, provider call, or randomization is implemented by this backend.

When the module is ready, import its function in `src/modules/service.ts` and add `judge: judge` to the `runService` options at the bottom of that file. The only Judge invocation is inside the service and passes exactly the three allowed strings. The orchestrator checks the returned scorecard before publishing it.

Until connected, both successful outputs are preserved, the run is `partial`, and `judge.error.code` is `configuration_error`. `reliability.enabled` stays false. Neither a scorecard nor a winner is invented.

## Demo storage and verification

Runs are stored in one process-local Map. Restarting Express clears them. Use one API process for the demo; multiple workers do not share run state.

From `server/`, run `npm run typecheck`, `npm test`, and `npm run build`. The tests use fake provider responses to verify isolation, live polling, Unicode preservation, and failures. They do not validate real Gemini access. After adding a free-tier project API key, run `npm run check:gemini` and record samples using `npm run sample` as described in [examples/README.md](examples/README.md).
