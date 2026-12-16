import { randomInt } from "node:crypto";
import { z } from "zod";
import type { JudgeResult, Scores, Side } from "./contracts.js";
import { generate, RunError } from "./gemini.js";
import { judgePrompt, recheckPrompt } from "./judgePrompt.js";

const score = z.int().min(0).max(10);
const axes = z.strictObject({ accuracy: score, quality: score, efficiency: score });
const decision = z.strictObject({
  winner: z.enum(["a", "b", "tie"]),
  verdict: z.string().trim().min(1).max(500),
});
const scorecard = z.strictObject({ a: axes, b: axes, ...decision.shape });
type Card = z.infer<typeof scorecard>;

// Use the same constraints for Gemini's JSON schema and our runtime checks.
const { $schema, ...responseSchema } = z.toJSONSchema(scorecard);
const { $schema: decisionDraft, ...decisionSchema } = z.toJSONSchema(decision);

function total(scores: Scores) {
  return scores.accuracy + scores.quality + scores.efficiency;
}

function invalid(reason: string) {
  return new RunError("invalid_judge", `Judge error. ${reason} No winner declared.`);
}

function parseJSON(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw invalid("The response was not valid JSON.");
  }
}

function parseCard(raw: string, first: Side): Card {
  const parsed = scorecard.safeParse(parseJSON(raw));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    if (field === "verdict") throw invalid("The verdict must contain 1–500 characters.");
    if (field === "winner") throw invalid("The winner must be a, b or tie.");
    if (field === "a" || field === "b") {
      const side = field === first ? "A" : "B";
      throw invalid(`Output ${side} needs exactly three integer scores from 0 to 10.`);
    }
    throw invalid("The response did not match the required scorecard fields.");
  }

  return parsed.data;
}

function agreesWithScores({ a, b, winner }: Card) {
  const diff = total(a) - total(b);
  return winner === (diff === 0 ? "tie" : diff > 0 ? "a" : "b");
}

function finalize(card: Card, first: Side): JudgeResult {
  const { a, b, winner, verdict } = card;
  if (!agreesWithScores(card)) {
    throw invalid(total(a) === total(b)
      ? "Both totals were equal, but the Judge did not declare a tie."
      : "The Judge’s declared winner disagreed with the score totals.");
  }

  if (first === "a") return { ...card, presented_first: first };
  return {
    a: b,
    b: a,
    winner: winner === "tie" ? "tie" : winner === "a" ? "b" : "a",
    verdict: verdict.replace(/\bOutput ([AB])\b/gi, (_, side: string) =>
      side.toUpperCase() === "A" ? "Output B" : "Output A"),
    presented_first: first,
  };
}

export function readScorecard(raw: string, first: Side): JudgeResult {
  return finalize(parseCard(raw, first), first);
}

export async function judge(task: string, rawOutputA: string, rawOutputB: string): Promise<JudgeResult> {
  const first = randomInt(2) === 0 ? "a" : "b";
  const request = JSON.stringify({
    task,
    "Output A": first === "a" ? rawOutputA : rawOutputB,
    "Output B": first === "a" ? rawOutputB : rawOutputA,
  });
  const model = process.env.JUDGE_MODEL || "gemini-3.1-flash-lite";
  const card = parseCard(await generate(model, judgePrompt, request, responseSchema), first);
  if (agreesWithScores(card)) return finalize(card, first);

  // Keep the six validated scores in Judge order. Only the decision can change.
  const instruction = recheckPrompt(total(card.a), total(card.b));
  const raw = await generate(model, instruction, request, decisionSchema);
  const checked = decision.safeParse(parseJSON(raw));
  if (!checked.success) throw invalid("The Judge returned an invalid decision on recheck.");
  return { ...finalize({ ...card, ...checked.data }, first), winner_rechecked: true };
}
