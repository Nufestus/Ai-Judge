import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { toFrontendRun } from "../src/contracts.js";
import { RunError as JudgeError } from "../src/gemini.js";
import { createCandidateRunner } from "../src/geminiClient.js";
import { createJudgeAdapter } from "../src/judgeAdapter.js";
import { createRunService } from "../src/modules/service.js";
import type { Run } from "../src/modules/types.js";

const input = {
    task: "  Explain 2 + 2. 🌍\n",
    prompt_a: "PRIVATE_PROMPT_A",
    prompt_b: "PRIVATE_PROMPT_B",
};
const outputA = "  Adding two and two gives four.\n";
const outputB = "Four.";
const scoresA = { accuracy: 10, quality: 9, efficiency: 9 };
const scoresB = { accuracy: 8, quality: 8, efficiency: 8 };

async function finish(run: Run) {
    const deadline = Date.now() + 2_000;
    while (!run.finished_at && Date.now() < deadline) {
        await delay(5);
    }
    assert.ok(run.finished_at, "run should finish");
}

for (const recheck of [false, true]) {
    test(`Anouar's Judge integrates with candidates and frontend${recheck ? " after rechecking" : ""}`, async (t) => {
        const previousKey = process.env.GEMINI_API_KEY;
        process.env.GEMINI_API_KEY = "test-only-key";
        t.after(() => {
            if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
            else process.env.GEMINI_API_KEY = previousKey;
        });

        let candidateCalls = 0;
        let judgeCalls = 0;
        let originalAPresentedFirst = false;

        const runner = createCandidateRunner({
            apiKey: "test-only-key",
            candidateModel: "test-candidate",
            temperature: 1,
            maxOutputTokens: 2048,
            timeoutMs: 500,
        }, {
            models: {
                async generateContent(request) {
                    candidateCalls++;
                    assert.equal(request.contents, input.task);
                    return { text: request.config?.systemInstruction === input.prompt_a ? outputA : outputB };
                },
            },
        });

        t.mock.method(globalThis, "fetch", async (url: string | URL | Request, options?: RequestInit) => {
            assert.ok(String(url).startsWith("https://generativelanguage.googleapis.com/"));
            judgeCalls++;
            const body = JSON.parse(String(options?.body));
            const payload = JSON.parse(body.contents[0].parts[0].text);
            assert.deepEqual(Object.keys(payload).sort(), ["Output A", "Output B", "task"]);
            assert.equal(payload.task, input.task);
            assert.ok(!JSON.stringify(body).includes(input.prompt_a));
            assert.ok(!JSON.stringify(body).includes(input.prompt_b));

            originalAPresentedFirst = payload["Output A"] === outputA;
            assert.equal(payload["Output B"], originalAPresentedFirst ? outputB : outputA);
            const correctWinner = originalAPresentedFirst ? "a" : "b";
            const decision = {
                winner: recheck && judgeCalls === 1 ? (correctWinner === "a" ? "b" : "a") : correctWinner,
                verdict: "The more detailed answer explains the calculation clearly.",
            };
            const card = judgeCalls === 1 ? {
                a: originalAPresentedFirst ? scoresA : scoresB,
                b: originalAPresentedFirst ? scoresB : scoresA,
                ...decision,
            } : decision;

            return Response.json({
                candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(card) }] } }],
            });
        });

        const service = createRunService({
            runCandidate: runner,
            judge: createJudgeAdapter(),
            candidateModel: "test-candidate",
            judgeModel: "test-judge",
            timeoutMs: 500,
            judgeTimeoutMs: 1_000,
        });
        const run = service.createRun(input);
        const pending = toFrontendRun(run);
        assert.equal(pending.status, "running");
        assert.equal(pending.a.result, null);
        await finish(run);

        assert.equal(candidateCalls, 2);
        assert.equal(judgeCalls, recheck ? 2 : 1);
        assert.equal(run.status, "completed");
        assert.equal(run.judge.winner, "a");
        assert.equal(run.judge.winner_rechecked, recheck);
        assert.deepEqual(run.judge.scores, { a: scoresA, b: scoresB });
        assert.equal(run.reliability.presented_first, originalAPresentedFirst ? "candidate_a" : "candidate_b");

        const view = toFrontendRun(run);
        assert.equal(view.status, "done");
        assert.equal(view.a.result, outputA);
        assert.equal(view.b.result, outputB);
        assert.equal(view.judge.result?.winner, "a");
        assert.equal(view.judge.result?.presented_first, originalAPresentedFirst ? "a" : "b");
        assert.equal(Boolean(view.judge.result?.winner_rechecked), recheck);
        assert.equal(view.metadata?.judge_model, "test-judge");
    });
}

test("the frontend keeps a successful output when judging is skipped", async () => {
    const service = createRunService({
        candidateModel: "test-candidate",
        runCandidate: async (prompt) => {
            if (prompt === input.prompt_a) throw new Error("private provider details");
            return outputB;
        },
    });
    const run = service.createRun(input);
    await finish(run);

    const view = toFrontendRun(run);
    assert.equal(view.status, "error");
    assert.equal(view.a.status, "error");
    assert.equal(view.b.result, outputB);
    assert.equal(view.judge.status, "error");
    assert.equal(view.judge.error?.code, "missing_output");
    assert.ok(!JSON.stringify(view).includes("private provider details"));
});

test("Judge errors retain their safe category at the backend boundary", async () => {
    const cases = {
        missing_key: "configuration_error",
        invalid_judge: "invalid_response",
        incomplete: "invalid_response",
        unavailable: "provider_unavailable",
        rate_limit: "rate_limit",
        quota: "quota",
        timeout: "timeout",
        network: "network",
    };

    for (const [sourceCode, expectedCode] of Object.entries(cases)) {
        const adapter = createJudgeAdapter(async () => {
            throw new JudgeError(sourceCode, "Safe Judge failure.");
        });
        await assert.rejects(adapter(input.task, outputA, outputB), { code: expectedCode });
    }
});
