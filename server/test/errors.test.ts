import assert from "node:assert/strict";
import { test } from "node:test";
import { describeError } from "../src/modules/errors.js";
import type { ErrorCode } from "../src/modules/types.js";

const cases: { name: string; error: unknown; expected: ErrorCode }[] = [
    {
        name: "per-minute rate limit despite generic billing advice",
        error: { status: 429, message: "Quota exceeded; check plan and billing. GenerateRequestsPerMinutePerProjectPerModel" },
        expected: "rate_limit",
    },
    {
        name: "daily quota",
        error: { status: 429, message: "GenerateRequestsPerDay quota exhausted" },
        expected: "quota",
    },
    {
        name: "depleted credits",
        error: { status: 402, message: "payment required" },
        expected: "quota",
    },
    {
        name: "invalid key",
        error: { status: 401, message: "invalid credentials" },
        expected: "authentication",
    },
    {
        name: "project permissions",
        error: { status: 403, message: "permission denied" },
        expected: "authentication",
    },
    {
        name: "unavailable model",
        error: { status: 404, message: "model not found" },
        expected: "model_unavailable",
    },
    {
        name: "unsupported model settings",
        error: { status: 400, message: "invalid configuration" },
        expected: "configuration_error",
    },
    {
        name: "provider timeout",
        error: { status: 504, message: "deadline exceeded" },
        expected: "timeout",
    },
    {
        name: "aborted request",
        error: new DOMException("aborted", "AbortError"),
        expected: "timeout",
    },
    {
        name: "network failure",
        error: new TypeError("fetch failed"),
        expected: "network",
    },
    {
        name: "temporary provider failure",
        error: { status: 500, message: "provider internal error" },
        expected: "provider_unavailable",
    },
];

for (const scenario of cases) {
    test(`safe provider error: ${scenario.name}`, () => {
        const result = describeError(scenario.error, "candidate");
        assert.equal(result.code, scenario.expected);
        assert.ok(result.message.length > 0);
        assert.deepEqual(Object.keys(result).sort(), ["code", "message"]);
    });
}

test("provider credentials, URLs and stack traces are never returned", () => {
    const error = new Error("Request to https://example.test?key=private-secret failed");
    const details = describeError(error, "candidate");

    assert.equal(details.code, "candidate_error");
    assert.ok(!JSON.stringify(details).includes("private-secret"));
    assert.ok(!JSON.stringify(details).includes("https://"));
    assert.ok(!("stack" in details));
});
