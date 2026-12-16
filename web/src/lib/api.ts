import type { Inputs, Run } from "../../../server/src/contracts";
import { toFrontendRun } from "../../../server/src/contracts";
export type { Inputs, Run, Side } from "../../../server/src/contracts";

async function request(path: string, init?: RequestInit) {
  let response: Response;
  try {
    response = await fetch("/api/runs" + path, {
      ...init,
      cache: "no-store",
      signal: init?.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000),
    });
  } catch {
    throw new Error("Lost connection to the arena. Check the server and try again.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    throw new Error(body?.error?.message || "Arena unavailable. Check that the Express API is running.");
  }
  return body;
}

export async function startRun(inputs: Inputs): Promise<string> {
  const body = await request("", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(inputs),
  });
  if (!body.run_id) throw new Error("The server did not return a battle ID.");
  return body.run_id;
}

export async function getRun(id: string, signal: AbortSignal): Promise<Run> {
  const run = await request("/" + encodeURIComponent(id), { signal });
  if (run.run_id !== id || !run.candidate_a || !run.candidate_b || !run.judge || !run.reliability) {
    throw new Error("The server returned an incomplete battle.");
  }
  return toFrontendRun(run);
}
