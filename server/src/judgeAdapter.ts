import { judge } from "./judge.js";
import { RunError as JudgeError } from "./gemini.js";
import { RunError } from "./modules/errors.js";
import type { ErrorCode, Judge } from "./modules/types.js";

const errorCodes: Record<string, ErrorCode> = {
    missing_key: "configuration_error",
    invalid_judge: "invalid_response",
    incomplete: "invalid_response",
    unavailable: "provider_unavailable",
    provider: "judge_error",
    quota: "quota",
    rate_limit: "rate_limit",
    timeout: "timeout",
    network: "network",
};

export const judgeOutputs: Judge = async (task, rawOutputA, rawOutputB) => {
    try {
        const result = await judge(task, rawOutputA, rawOutputB);

        return {
            scores: { a: result.a, b: result.b },
            verdict: result.verdict,
            winner: result.winner,
            presented_first: result.presented_first === "a" ? "candidate_a" : "candidate_b",
            winner_rechecked: result.winner_rechecked,
        };
    } catch (error) {
        if (error instanceof JudgeError) {
            const code = errorCodes[error.code] ?? "judge_error";
            throw new RunError(code, error.message);
        }

        throw error;
    }
};
