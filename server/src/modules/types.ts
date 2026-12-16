import { z } from "zod";

// Check for empty input without changing the text sent to the models.
const requiredText = z.string().refine((value) => value.trim().length > 0, {
    message: "This field cannot be empty",
});

export const createRunSchema = z.object({
    body: z.object({
        task: requiredText,
        prompt_a: requiredText,
        prompt_b: requiredText,
    }),
});

const scoresSchema = z.object({
    accuracy: z.number().int().min(0).max(10),
    quality: z.number().int().min(0).max(10),
    efficiency: z.number().int().min(0).max(10),
});

export const judgeResultSchema = z.object({
    scores: z.object({
        a: scoresSchema,
        b: scoresSchema,
    }),
    verdict: requiredText,
    winner: z.enum(["a", "b", "tie"]),
    presented_first: z.enum(["candidate_a", "candidate_b"]),
    winner_rechecked: z.literal(true).optional(),
});

export type CreateRunInput = z.infer<typeof createRunSchema>["body"];
export type JudgeResult = z.infer<typeof judgeResultSchema>;

export type ErrorCode =
    | "configuration_error"
    | "authentication"
    | "model_unavailable"
    | "provider_unavailable"
    | "candidate_error"
    | "judge_error"
    | "invalid_response"
    | "missing_output"
    | "rate_limit"
    | "quota"
    | "timeout"
    | "network";

export interface RunErrorDetails {
    code: ErrorCode;
    message: string;
}

export interface CandidateState {
    status: "pending" | "running" | "done" | "error";
    raw_output: string | null;
    error: RunErrorDetails | null;
    duration_ms: number | null;
}

export type Judge = (
    task: string,
    rawOutputA: string,
    rawOutputB: string,
) => Promise<JudgeResult>;

export type RunCandidate = (
    systemPrompt: string,
    task: string,
    signal: AbortSignal,
) => Promise<string>;

export interface Run extends CreateRunInput {
    run_id: string;
    status: "running" | "completed" | "partial" | "failed";
    created_at: string;
    finished_at: string | null;
    candidate_a: CandidateState;
    candidate_b: CandidateState;
    judge: {
        status: "pending" | "running" | "done" | "error" | "skipped";
        scores: JudgeResult["scores"] | null;
        verdict: string | null;
        winner: JudgeResult["winner"] | null;
        error: RunErrorDetails | null;
        winner_rechecked: boolean;
    };
    reliability: {
        technique: "randomized_judge_order";
        enabled: boolean;
        presented_first: JudgeResult["presented_first"] | null;
    };
    metadata: {
        candidate_model: string | null;
        judge_model: string | null;
        temperature: number;
        max_output_tokens: number;
        timeout_ms: number;
        judge_timeout_ms: number;
    };
}
