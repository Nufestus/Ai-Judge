import assert from "node:assert/strict";
import { test } from "node:test";
import { readScorecard } from "../src/judge.js";

const a = { accuracy: 10, quality: 9, efficiency: 8 };
const b = { accuracy: 3, quality: 4, efficiency: 5 };
const verdict = "Output A is correct. Output B misses a constraint.";
const valid = { a, b, verdict, winner: "a" };

test("maps the entire scorecard back to the original candidates", () => {
  const raw = JSON.stringify(valid);
  assert.deepEqual(readScorecard(raw, "a"), { ...valid, presented_first: "a" });
  assert.deepEqual(readScorecard(raw, "b"), {
    a: b, b: a, winner: "b", presented_first: "b",
    verdict: "Output B is correct. Output A misses a constraint.",
  });
  const secondWins = JSON.stringify({ a: b, b: a, winner: "b", verdict });
  assert.equal(readScorecard(secondWins, "b").winner, "a");
  assert.equal(readScorecard(secondWins, "a").winner, "b");
});

test("equal sums are a tie in either order", () => {
  const raw = JSON.stringify({ ...valid, b: { ...a, accuracy: 8, efficiency: 10 }, winner: "tie" });
  assert.equal(readScorecard(raw, "a").winner, "tie");
  assert.equal(readScorecard(raw, "b").winner, "tie");
});

test("reports the failed check without echoing model text or mixing up shuffled labels", () => {
  assert.throws(() => readScorecard("bad JSON", "a"), /not valid JSON/);
  const read = (change: object) => () => readScorecard(JSON.stringify({ ...valid, ...change }), "b");
  assert.throws(read({ verdict: "x".repeat(501) }), /verdict must contain/);
  assert.throws(read({ winner: "A" }), /winner must be/);
  assert.throws(read({ a: { ...a, quality: 12 } }), /Output B needs/);
  assert.throws(read({ b: a }), /equal/);
  assert.throws(read({ winner: "b" }), /disagreed/);
  assert.throws(read({ extra: "private" }), /required scorecard fields/);
});

test("rejects invalid JSON, wrong types, missing or extra fields and conflicting totals", () => {
  const invalid = [
    "not JSON", "null", "{}",
    ...[false, true, null, "10", -1, 11, 2.5, undefined].map(accuracy =>
      JSON.stringify({ ...valid, a: { ...a, accuracy } })),
    ...[{ verdict: "   " }, { verdict: "x".repeat(501) }, { winner: "c" }, { winner: "b" },
      { winner: "tie" }, { b: a }, { b: { ...b, extra: true } }, { b: undefined }]
      .map(change => JSON.stringify({ ...valid, ...change })),
  ];
  for (const raw of invalid) {
    assert.throws(() => readScorecard(raw, "b"), { code: "invalid_judge" });
  }
});
