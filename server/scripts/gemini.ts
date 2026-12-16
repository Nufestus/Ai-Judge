import { GoogleGenAI } from "@google/genai";
import { config } from "../src/config.js";
import { createCandidateRunner } from "../src/geminiClient.js";
import { describeError, RunError } from "../src/modules/errors.js";

async function listModels() {
    if (!config.gemini.apiKey) {
        throw new RunError("configuration_error", "Set GEMINI_API_KEY in server/.env first.");
    }

    const client = new GoogleGenAI({ apiKey: config.gemini.apiKey });
    const models = await client.models.list({
        config: {
            pageSize: 100,
            httpOptions: { timeout: config.gemini.timeoutMs },
        },
    });

    for await (const model of models) {
        if (model.supportedActions?.includes("generateContent")) {
            console.log(model.name?.replace(/^models\//, ""));
        }
    }
}

async function checkGemini() {
    const runCandidate = createCandidateRunner(config.gemini);
    const output = await runCandidate(
        "Answer the user's question in one short sentence.",
        "What is 2 + 2?",
        AbortSignal.timeout(config.gemini.timeoutMs),
    );

    console.log(`Model: ${config.gemini.candidateModel}`);
    console.log(output);
}

try {
    if (process.argv[2] === "list") {
        await listModels();
    } else {
        await checkGemini();
    }
} catch (error) {
    const details = describeError(error, "candidate");
    console.error(`${details.code}: ${details.message}`);
    process.exitCode = 1;
}
