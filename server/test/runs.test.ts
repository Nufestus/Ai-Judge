import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import type { TestContext } from "node:test";
import type { GenerateContentParameters } from "@google/genai";
import { createApp } from "../src/app.js";
import { createCandidateRunner } from "../src/geminiClient.js";
import { createRunService, runService } from "../src/modules/service.js";
import type { RunService } from "../src/modules/service.js";
import type { JudgeResult, Run } from "../src/modules/types.js";

const input = {
    task: "  مرحبا 🌍\nExplain 2 + 2.  ",
    prompt_a: "Prompt A",
    prompt_b: "Prompt B",
};
const scorecard: JudgeResult = {
    scores: {
        a: { accuracy: 9, quality: 8, efficiency: 7 },
        b: { accuracy: 7, quality: 7, efficiency: 7 },
    },
    verdict: "A addresses the task more accurately.",
    winner: "a",
    presented_first: "candidate_b",
};

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => {
        resolve = done;
    });
    return { promise, resolve };
}

async function waitFor<T>(read: () => T | Promise<T>, ready: (value: T) => boolean): Promise<T> {
    const deadline = Date.now() + 2_000;
    while (Date.now() < deadline) {
        const value = await read();
        if (ready(value)) return value;
        await delay(5);
    }
    throw new Error("Timed out waiting for run state.");
}

async function startApp(t: TestContext, service: RunService): Promise<string> {
    t.mock.method(runService, "createRun", service.createRun);
    t.mock.method(runService, "getRun", service.getRun);

    const server = createApp().listen(0, "127.0.0.1");
    t.after(() => new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    return `http://127.0.0.1:${address.port}`;
}

function post(base: string, body: unknown) {
    return fetch(`${base}/api/runs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
}

test("POST rejects invalid fields; malformed JSON and unknown IDs return JSON errors", async (t) => {
    let candidateCalls = 0;
    const service = createRunService({
        candidateModel: "test-model",
        runCandidate: async () => {
            candidateCalls++;
            return "unused";
        },
    });
    const base = await startApp(t, service);
    for (const body of [null, [], 42, {}, { ...input, task: " \n\t" }, { ...input, prompt_a: 123 }, { ...input, prompt_b: null }]) {
        const response = await post(base, body);
        assert.equal(response.status, 400);
        const json = await response.json();
        assert.equal(json.error.code, "invalid_input");
    }
    const malformed = await fetch(`${base}/api/runs`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{",
    });
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error.code, "invalid_input");
    const missing = await fetch(`${base}/api/runs/unknown`);
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error.code, "not_found");
    assert.equal(candidateCalls, 0);
});

test("POST accepts promptly, polling preserves Unicode and independent progress, Judge receives only three strings", async (t) => {
    const a = deferred<string>();
    const b = deferred<string>();
    let judgeArgs: string[] = [];
    const service = createRunService({
        candidateModel: "test-model",
        runCandidate: (prompt) => prompt === input.prompt_a ? a.promise : b.promise,
        judge: async (...args) => {
            judgeArgs = args;
            return scorecard;
        },
    });
    const base = await startApp(t, service);
    const response = await post(base, input);
    assert.equal(response.status, 202);
    const accepted = await response.json();
    assert.deepEqual(Object.keys(accepted), ["run_id"]);
    assert.match(accepted.run_id, /^[0-9a-f-]{36}$/);
    assert.equal(response.headers.get("location"), `/api/runs/${accepted.run_id}`);
    const readRun = async (): Promise<Run> => {
        const snapshot = await fetch(`${base}/api/runs/${accepted.run_id}`);
        assert.equal(snapshot.status, 200);
        assert.equal(snapshot.headers.get("cache-control"), "no-store");
        return snapshot.json();
    };
    const running = await waitFor(readRun, (run) => run.candidate_b.status === "running");
    assert.equal(running.task, input.task);
    assert.equal(running.prompt_a, input.prompt_a);
    assert.equal(running.judge.scores, null);
    assert.equal(running.judge.winner, null);
    assert.equal(running.reliability.enabled, false);
    assert.deepEqual(judgeArgs, []);
    a.resolve("  Raw A 🌍\n");
    const intermediate = await waitFor(readRun, (run) => run.candidate_a.status === "done");
    assert.equal(intermediate.candidate_a.raw_output, "  Raw A 🌍\n");
    assert.equal(intermediate.candidate_b.status, "running");
    assert.equal(intermediate.status, "running");
    b.resolve("Raw B");
    const done = await waitFor(readRun, (run) => run.status === "completed");
    assert.deepEqual(judgeArgs, [input.task, "  Raw A 🌍\n", "Raw B"]);
    assert.deepEqual(done.judge.scores, scorecard.scores);
    assert.equal(done.judge.winner, "a");
    assert.equal(done.reliability.presented_first, "candidate_b");
    assert.equal(done.reliability.enabled, true);
    assert.ok(done.finished_at);
    assert.equal(done.metadata.candidate_model, "test-model");
});

for (const failedPrompt of [input.prompt_a, input.prompt_b]) {
    test(`failure of ${failedPrompt} preserves the other output and skips judging`, async () => {
        let judgeCalls = 0;
        const service = createRunService({
            candidateModel: "test-model",
            runCandidate: async (prompt) => {
                if (prompt === failedPrompt) throw { status: 429, message: "private-provider-details" };
                return "successful raw output";
            },
            judge: async () => {
                judgeCalls++;
                return scorecard;
            },
        });
        const run = service.createRun(input);
        await waitFor(() => run, (value) => value.finished_at !== null);
        const failed = failedPrompt === input.prompt_a ? run.candidate_a : run.candidate_b;
        const successful = failedPrompt === input.prompt_a ? run.candidate_b : run.candidate_a;
        assert.equal(run.status, "partial");
        assert.equal(failed.error?.code, "rate_limit");
        assert.equal(successful.raw_output, "successful raw output");
        assert.equal(run.judge.status, "skipped");
        assert.equal(run.judge.winner, null);
        assert.equal(judgeCalls, 0);
        assert.ok(!JSON.stringify(run).includes("private-provider-details"));
    });
}

test("both candidates failing records quota errors and a failed run", async () => {
    const service = createRunService({
        candidateModel: "test-model",
        runCandidate: async () => { throw { status: 429, message: "Daily quota exhausted; secret-key" }; },
    });
    const run = service.createRun(input);
    await waitFor(() => run, (value) => value.finished_at !== null);
    assert.equal(run.status, "failed");
    assert.equal(run.candidate_a.error?.code, "quota");
    assert.equal(run.candidate_b.error?.code, "quota");
    assert.equal(run.judge.status, "skipped");
    assert.ok(!JSON.stringify(run).includes("secret-key"));
});

test("a hanging candidate times out without losing the successful output", async () => {
    let candidateSignal: AbortSignal | undefined;
    const service = createRunService({
        candidateModel: "test-model",
        timeoutMs: 20,
        runCandidate: async (prompt, _task, signal) => {
            if (prompt === input.prompt_b) return "B completed";
            candidateSignal = signal;
            return new Promise<string>(() => {});
        },
    });
    const run = service.createRun(input);
    await waitFor(() => run, (value) => value.finished_at !== null);
    assert.equal(run.status, "partial");
    assert.equal(run.candidate_a.error?.code, "timeout");
    assert.equal(run.candidate_b.raw_output, "B completed");
    assert.equal(candidateSignal?.aborted, true);
});

for (const scenario of ["missing", "throws", "invalid", "timeout", "invalid_scores", "empty_verdict"] as const) {
    test(`Judge ${scenario}: keep raw outputs and report an error without a winner`, async () => {
        const judge = scenario === "missing" ? undefined : async (): Promise<JudgeResult> => {
            if (scenario === "throws") throw new Error("private-judge-secret");
            if (scenario === "timeout") return new Promise(() => {});
            if (scenario === "invalid_scores") {
                return {
                    ...scorecard,
                    scores: {
                        a: scorecard.scores.a,
                        b: { accuracy: 11, quality: 7, efficiency: 7.5 },
                    },
                };
            }
            if (scenario === "empty_verdict") return { ...scorecard, verdict: " \n" };
            return { ...scorecard, winner: "b" };
        };
        const service = createRunService({
            candidateModel: "test-model", timeoutMs: 20,
            runCandidate: async (prompt) => `${prompt} output`, judge,
        });
        const run = service.createRun(input);
        await waitFor(() => run, (value) => value.finished_at !== null);
        assert.equal(run.status, "partial");
        assert.equal(run.candidate_a.raw_output, "Prompt A output");
        assert.equal(run.candidate_b.raw_output, "Prompt B output");
        assert.equal(run.judge.status, "error");
        assert.equal(run.judge.scores, null);
        assert.equal(run.judge.winner, null);
        assert.equal(run.judge.error?.code, {
            missing: "configuration_error",
            throws: "judge_error",
            invalid: "invalid_response",
            timeout: "timeout",
            invalid_scores: "invalid_response",
            empty_verdict: "invalid_response",
        }[scenario]);
        assert.ok(!JSON.stringify(run).includes("private-judge-secret"));
    });
}

test("separate Gemini payloads share model, task and settings without cross-prompt leakage", async () => {
    const requests: GenerateContentParameters[] = [];
    const runner = createCandidateRunner({
        apiKey: "test-only", candidateModel: "test-model", temperature: 1, maxOutputTokens: 2048, timeoutMs: 100,
    }, { models: { generateContent: async (request) => { requests.push(request); return { text: "  raw 🌍\n" }; } } });
    const service = createRunService({ candidateModel: "test-model", runCandidate: runner });
    const first = service.createRun(input);
    const second = service.createRun(input);
    assert.notEqual(first.run_id, second.run_id);
    await waitFor(() => first, (value) => value.finished_at !== null);
    await waitFor(() => second, (value) => value.finished_at !== null);
    assert.equal(requests.length, 4);
    for (let index = 0; index < requests.length; index++) {
        const request = requests[index]!;
        assert.equal(request.model, "test-model");
        assert.equal(request.contents, input.task);
        assert.equal(request.config?.systemInstruction, index % 2 === 0 ? input.prompt_a : input.prompt_b);
        assert.equal(request.config?.temperature, 1);
        assert.equal(request.config?.maxOutputTokens, 2048);
        assert.equal(request.config?.automaticContinuation, false);
        assert.ok(!JSON.stringify(request).includes(index % 2 === 0 ? input.prompt_b : input.prompt_a));
    }
    assert.equal(first.candidate_a.raw_output, "  raw 🌍\n");
});

test("missing Gemini configuration and empty provider data are explicit failures", async () => {
    const settings = { apiKey: "", candidateModel: null, temperature: 1, maxOutputTokens: 2048, timeoutMs: 100 };
    const runner = createCandidateRunner(settings);
    await assert.rejects(runner("prompt", "task", new AbortController().signal), { code: "configuration_error" });
    const emptyRunner = createCandidateRunner({ ...settings, apiKey: "test-only", candidateModel: "test-model" }, {
        models: { generateContent: async () => ({ text: " \n" }) },
    });
    await assert.rejects(emptyRunner("prompt", "task", new AbortController().signal), { code: "invalid_response" });
});
