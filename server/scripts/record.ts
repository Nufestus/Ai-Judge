import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { config } from "../src/config.js";
import { createRunSchema } from "../src/modules/types.js";
import type { Run } from "../src/modules/types.js";

async function recordSample() {
    const filename = process.argv[2] ?? "examples/recursion.json";
    const contents = await readFile(resolve(filename), "utf8");
    const validateData = createRunSchema.safeParse({ body: JSON.parse(contents) });

    if (!validateData.success) {
        throw new Error("The sample must contain nonempty task, prompt_a, and prompt_b strings.");
    }

    const host = config.host === "0.0.0.0" ? "127.0.0.1" : config.host;
    const baseUrl = process.env.API_BASE_URL ?? `http://${host}:${config.port}`;
    const response = await fetch(`${baseUrl}/api/runs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validateData.data.body),
        signal: AbortSignal.timeout(5_000),
    });

    if (response.status !== 202) {
        throw new Error(`The server rejected the sample (HTTP ${response.status}).`);
    }

    const accepted = z.object({ run_id: z.uuid() }).safeParse(await response.json());

    if (!accepted.success) {
        throw new Error("The server did not return a valid run_id.");
    }

    const runId = accepted.data.run_id;
    const deadline = Date.now() + 5 * 60_000;

    console.log(`Recording run ${runId}...`);

    while (Date.now() < deadline) {
        const snapshot = await fetch(`${baseUrl}/api/runs/${runId}`, {
            signal: AbortSignal.timeout(5_000),
        });

        if (!snapshot.ok) {
            throw new Error(`Polling failed (HTTP ${snapshot.status}).`);
        }

        const run: Run = await snapshot.json();

        if (run.status !== "running") {
            await mkdir("samples", { recursive: true });
            const destination = resolve("samples", `${runId}.json`);
            await writeFile(destination, JSON.stringify(run, null, 4) + "\n", { flag: "wx" });

            console.log(`Saved ${run.status} run to ${destination}`);

            console.log(`Candidate A: ${run.candidate_a.status}; candidate B: ${run.candidate_b.status}`);

            if (run.judge.error) {
                console.log(`Judge: ${run.judge.error.code} — ${run.judge.error.message}`);
            }
            return;
        }

        await delay(1_000);
    }

    throw new Error("The run did not finish within five minutes.");
}

try {
    await recordSample();
} catch (error) {
    if (error instanceof SyntaxError) {
        console.error("The sample input or API response is not valid JSON.");
    } else if (error instanceof TypeError) {
        console.error("Could not reach the API. Check that it is running at API_BASE_URL (or HOST/PORT).");
    } else if (error instanceof Error) {
        console.error(error.message);
    } else {
        console.error("Could not record the sample.");
    }
    process.exitCode = 1;
}
