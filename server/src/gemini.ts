import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import type { Failure } from "./contracts.js";

export class RunError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

export function publicError(error: unknown): Failure {
  return error instanceof RunError
    ? { code: error.code, message: error.message }
    : { code: "internal_error", message: "This stage failed. Please try again." };
}

const responseBody = z.object({
  candidates: z.array(z.object({
    finishReason: z.string(),
    content: z.object({
      parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })),
    }),
  })).min(1),
});

// Retry only the unavailable call. All attempts share the same deadline.
async function fetchGemini(url: string, options: RequestInit, signal: AbortSignal) {
  const unavailable = new RunError("unavailable", "Gemini is temporarily unavailable (HTTP 503). Please try again later.");
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { ...options, signal });
    if (response.status !== 503) return response;
    await response.body?.cancel();
    if (attempt === 2) throw unavailable;

    const retryAfter = response.headers.get("retry-after")?.trim() ?? "";
    const requested = /^\d+$/.test(retryAfter)
      ? Number(retryAfter) * 1000
      : Date.parse(retryAfter) - Date.now();
    if (requested >= 60_000) throw unavailable;
    const backoff = 1000 * 2 ** attempt + Math.random() * 250;
    await delay(Math.max(backoff, requested || 0), undefined, { signal });
  }
}

export async function generate(
  model: string,
  instruction: string,
  input: string,
  schema?: object,
): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new RunError("missing_key", "Set GEMINI_API_KEY in server/.env and restart the API.");

  const url = "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(model) + ":generateContent";
  const timeout = AbortSignal.timeout(60_000);
  try {
    const response = await fetchGemini(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents: [{ role: "user", parts: [{ text: input }] }],
        generationConfig: schema ? { responseMimeType: "application/json", responseJsonSchema: schema } : undefined,
      }),
    }, timeout);
    if (response.status === 429) {
      const detail = await response.text();
      if (/per.?day|daily|billing|limit[: ]+0\b|quota exhausted/i.test(detail)) {
        throw new RunError("quota", "Gemini quota exhausted. Check your project limits.");
      }
      throw new RunError("rate_limit", "Gemini rate limit or quota reached (429). Retry later.");
    }
    if (!response.ok) {
      throw new RunError("provider", `Gemini request failed (HTTP ${response.status}). Check model access and configuration.`);
    }
    const body = responseBody.safeParse(await response.json().catch(() => null));
    const candidate = body.success ? body.data.candidates[0] : undefined;
    const text = candidate?.content.parts.filter(part => !part.thought).map(part => part.text).join("");
    if (candidate?.finishReason !== "STOP" || !text?.trim()) {
      throw new RunError("incomplete", "Gemini returned no complete answer. Try another request.");
    }
    return text;
  } catch (error) {
    if (error instanceof RunError) throw error;
    if (timeout.aborted) throw new RunError("timeout", "Gemini took too long. Try again.");
    throw new RunError("network", "Could not reach Gemini. Check the server connection.");
  }
}
