import { randomUUID } from "node:crypto";
import { config } from "../config.js";
import { createCandidateRunner } from "../geminiClient.js";
import { judgeOutputs } from "../judgeAdapter.js";
import { describeError, RunError } from "./errors.js";
import { judgeResultSchema } from "./types.js";
import type { CandidateState, CreateRunInput, Judge, JudgeResult, Run, RunCandidate } from "./types.js";

interface ServiceOptions {
    runCandidate: RunCandidate;
    judge?: Judge;
    candidateModel: string | null;
    judgeModel?: string;
    temperature?: number;
    maxOutputTokens?: number;
    timeoutMs?: number;
    judgeTimeoutMs?: number;
}

export interface RunService {
    createRun(data: CreateRunInput): Run;
    getRun(id: string): Run | undefined;
}

function createCandidateState(): CandidateState {
    return {
        status: "pending",
        raw_output: null,
        error: null,
        duration_ms: null,
    };
}

function createRunState(data: CreateRunInput, options: ServiceOptions): Run {
    return {
        run_id: randomUUID(),
        status: "running",
        task: data.task,
        prompt_a: data.prompt_a,
        prompt_b: data.prompt_b,
        created_at: new Date().toISOString(),
        finished_at: null,
        candidate_a: createCandidateState(),
        candidate_b: createCandidateState(),
        judge: {
            status: "pending",
            scores: null,
            verdict: null,
            winner: null,
            error: null,
            winner_rechecked: false,
        },
        reliability: {
            technique: "randomized_judge_order",
            enabled: false,
            presented_first: null,
        },
        metadata: {
            candidate_model: options.candidateModel,
            judge_model: options.judgeModel ?? null,
            temperature: options.temperature ?? 1,
            max_output_tokens: options.maxOutputTokens ?? 2048,
            timeout_ms: options.timeoutMs ?? 30_000,
            judge_timeout_ms: options.judgeTimeoutMs ?? options.timeoutMs ?? 125_000,
        },
    };
}

async function runCandidate(candidate: CandidateState, prompt: string, task: string, options: ServiceOptions) {
    candidate.status = "running";
    const startTime = performance.now();

    try {
        const output = await withTimeout(
            (signal) => options.runCandidate(prompt, task, signal),
            options.timeoutMs ?? 30_000,
        );

        if (typeof output !== "string" || !output.trim()) {
            throw new RunError("invalid_response", "The candidate returned no text.");
        }

        candidate.raw_output = output;
        candidate.status = "done";
    } catch (error) {
        candidate.error = describeError(error, "candidate");
        candidate.status = "error";
    } finally {
        candidate.duration_ms = Math.round(performance.now() - startTime);
    }
}

function skipJudge(run: Run) {
    let message = "Cannot judge fairly: outputs A and B are missing.";

    if (run.candidate_a.raw_output !== null) {
        message = "Cannot judge fairly: output B is missing.";
    } else if (run.candidate_b.raw_output !== null) {
        message = "Cannot judge fairly: output A is missing.";
    }

    run.judge.status = "skipped";
    run.judge.error = { code: "missing_output", message };

    if (run.candidate_a.raw_output === null && run.candidate_b.raw_output === null) {
        run.status = "failed";
    } else {
        run.status = "partial";
    }
}

function validateJudgeResult(result: unknown): JudgeResult {
    const validateData = judgeResultSchema.safeParse(result);

    if (!validateData.success) {
        throw new RunError("invalid_response", "The Judge returned an invalid scorecard.");
    }

    const data = validateData.data;
    const scoresA = data.scores.a;
    const scoresB = data.scores.b;
    const totalA = scoresA.accuracy + scoresA.quality + scoresA.efficiency;
    const totalB = scoresB.accuracy + scoresB.quality + scoresB.efficiency;

    let expectedWinner: JudgeResult["winner"] = "tie";

    if (totalA > totalB) {
        expectedWinner = "a";
    } else if (totalB > totalA) {
        expectedWinner = "b";
    }

    if (data.winner !== expectedWinner) {
        throw new RunError("invalid_response", "The Judge winner does not match the score totals.");
    }

    return data;
}

async function runJudge(run: Run, outputA: string, outputB: string, options: ServiceOptions) {
    run.judge.status = "running";

    try {
        const judge = options.judge;

        if (!judge) {
            throw new RunError("configuration_error", "The Judge module has not been connected yet.");
        }

        // The Judge only receives the task and raw outputs, never the prompts.
        const result = await withTimeout(
            () => judge(run.task, outputA, outputB),
            options.judgeTimeoutMs ?? options.timeoutMs ?? 125_000,
        );
        const data = validateJudgeResult(result);

        run.judge.scores = data.scores;
        run.judge.verdict = data.verdict;
        run.judge.winner = data.winner;
        run.judge.status = "done";
        run.judge.winner_rechecked = data.winner_rechecked ?? false;
        run.reliability.enabled = true;
        run.reliability.presented_first = data.presented_first;
        run.status = "completed";
    } catch (error) {
        run.judge.error = describeError(error, "judge");
        run.judge.status = "error";
        run.status = "partial";
    }
}

async function processRun(run: Run, options: ServiceOptions) {
    try {
        await Promise.allSettled([
            runCandidate(run.candidate_a, run.prompt_a, run.task, options),
            runCandidate(run.candidate_b, run.prompt_b, run.task, options),
        ]);

        const outputA = run.candidate_a.raw_output;
        const outputB = run.candidate_b.raw_output;

        if (outputA === null || outputB === null) {
            skipJudge(run);
            return;
        }

        await runJudge(run, outputA, outputB, options);
    } catch {
        run.status = "failed";
        run.judge.status = "error";
        run.judge.error = {
            code: "judge_error",
            message: "Run processing failed unexpectedly.",
        };
    } finally {
        run.finished_at = new Date().toISOString();
    }
}

async function withTimeout<T>(request: (signal: AbortSignal) => Promise<T>, timeoutMs: number): Promise<T> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const timeout = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
            reject(new RunError("timeout", "The model request timed out."));
            controller.abort();
        }, timeoutMs);
    });

    try {
        const result = Promise.resolve().then(() => request(controller.signal));
        return await Promise.race([result, timeout]);
    } finally {
        clearTimeout(timer);
    }
}

export function createRunService(options: ServiceOptions): RunService {
    // Each service has its own in-memory store, which is lost on restart.
    const runs = new Map<string, Run>();

    return {
        createRun(data) {
            const run = createRunState(data, options);
            runs.set(run.run_id, run);

            setImmediate(() => {
                void processRun(run, options);
            });

            return run;
        },

        getRun(id) {
            return runs.get(id);
        },
    };
}

export const runService = createRunService({
    runCandidate: createCandidateRunner(config.gemini),
    judge: judgeOutputs,
    candidateModel: config.gemini.candidateModel,
    judgeModel: config.gemini.judgeModel,
    temperature: config.gemini.temperature,
    maxOutputTokens: config.gemini.maxOutputTokens,
    timeoutMs: config.gemini.timeoutMs,
    judgeTimeoutMs: config.gemini.judgeTimeoutMs,
});
