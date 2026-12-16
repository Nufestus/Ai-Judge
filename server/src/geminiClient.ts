import { GoogleGenAI } from "@google/genai";
import type { GenerateContentParameters } from "@google/genai";
import { RunError } from "./modules/errors.js";
import type { RunCandidate } from "./modules/types.js";

interface CandidateSettings {
    apiKey: string;
    candidateModel: string | null;
    temperature: number;
    maxOutputTokens: number;
    timeoutMs: number;
}

export interface CandidateClient {
    models: {
        generateContent(request: GenerateContentParameters): Promise<{ text?: string }>;
    };
}

export function createCandidateRunner(
    settings: CandidateSettings,
    suppliedClient?: CandidateClient,
): RunCandidate {
    let client = suppliedClient;

    async function runCandidate(systemPrompt: string, task: string, signal: AbortSignal) {
        if (!settings.apiKey || !settings.candidateModel) {
            throw new RunError(
                "configuration_error",
                "Set GEMINI_API_KEY and CANDIDATE_MODEL in server/.env before running candidates.",
            );
        }

        if (!client) {
            client = new GoogleGenAI({ apiKey: settings.apiKey });
        }

        const response = await client.models.generateContent({
            model: settings.candidateModel,
            contents: task,
            config: {
                systemInstruction: systemPrompt,
                temperature: settings.temperature,
                maxOutputTokens: settings.maxOutputTokens,
                automaticContinuation: false,
                abortSignal: signal,
                httpOptions: {
                    timeout: settings.timeoutMs,
                    retryOptions: { attempts: 1 },
                },
            },
        });

        const output = response.text;

        if (typeof output !== "string" || !output.trim()) {
            throw new RunError("invalid_response", "The candidate returned no text.");
        }

        return output;
    }

    return runCandidate;
}
