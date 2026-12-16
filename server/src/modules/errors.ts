import type { ErrorCode, RunErrorDetails } from "./types.js";

export class RunError extends Error {
    readonly code: ErrorCode;

    constructor(code: ErrorCode, message: string) {
        super(message);
        this.code = code;
    }
}

export function describeError(
    error: unknown,
    stage: "candidate" | "judge",
): RunErrorDetails {
    if (error instanceof RunError) {
        return { code: error.code, message: error.message };
    }

    let status: unknown;
    let name: unknown;
    let message = "";

    if (typeof error === "object" && error !== null) {
        if ("status" in error) status = error.status;
        if ("name" in error) name = error.name;
        if ("message" in error && typeof error.message === "string") {
            message = error.message;
        }
    }

    // Inspect provider details only to classify errors; never return them to the browser.
    const quotaExceeded = /daily|per.?day|insufficient.?quota|quota exhausted|credits? (exhausted|depleted)/i.test(message);

    if (status === 402 || ((status === 429 || status === 403) && quotaExceeded)) {
        return { code: "quota", message: "The provider quota or available credit is exhausted." };
    }

    if (status === 429) {
        return { code: "rate_limit", message: "The provider rate limit was reached. Try again later." };
    }

    if (status === 401 || status === 403) {
        return {
            code: "authentication",
            message: "Gemini rejected the API key or project permissions. Check the server credentials.",
        };
    }

    if (status === 404) {
        return {
            code: "model_unavailable",
            message: "The configured model is unavailable. Check CANDIDATE_MODEL and project access.",
        };
    }

    if (status === 400) {
        return {
            code: "configuration_error",
            message: "Gemini rejected the request. Check the model and its supported generation settings.",
        };
    }

    if (name === "AbortError" || name === "TimeoutError" || status === 408 || status === 504) {
        return { code: "timeout", message: "The model request timed out." };
    }

    if (typeof status === "number" && status >= 500 && status < 600) {
        return {
            code: "provider_unavailable",
            message: "Gemini is temporarily unavailable. Try a new run later.",
        };
    }

    if (error instanceof TypeError || /fetch failed|ECONN|ENOTFOUND|network/i.test(message)) {
        return { code: "network", message: "Unable to reach the model provider." };
    }

    return { code: `${stage}_error`, message: `The ${stage} request failed.` };
}
