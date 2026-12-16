import type { Run } from "./api";

export const examples = [
  {
    title: "Explain recursion",
    task: "Explain recursion to a beginner in two sentences.",
    prompt_a: "Use a familiar analogy. Explain why the process stops.",
    prompt_b: "Give a technical definition and name the two parts of a recursive function.",
  },
  {
    title: "Write a product pitch",
    task: "Write a 30-word launch pitch for a solar-powered backpack.",
    prompt_a: "You are a copywriter. Open with a surprising question and end with a call to action.",
    prompt_b: "Speak directly to a hiker. Focus on one practical benefit, using simple language.",
  },
  {
    title: "Find a coding bug",
    task: "Why does [1, 20, 3].sort() give an unexpected order in JavaScript? Show the fix.",
    prompt_a: "Answer as a mentor. Walk through the error before showing the corrected code.",
    prompt_b: "Lead with the corrected code, then give one short sentence explaining why it works.",
  },
];

// A fixed UI fixture, never submitted or saved as a real battle.
export const preview: Run = {
  ...examples[0], run_id: "preview", status: "done",
  a: { status: "done", result: "Recursion is like opening a nesting doll and finding a smaller version of the same doll inside. A function calls itself on a smaller problem until it reaches the last doll, where it stops.", error: null },
  b: { status: "done", result: "Recursion is a technique in which a function calls itself. It uses a base case and a recursive case.", error: null },
  judge: {
    status: "done", error: null,
    result: {
      a: { accuracy: 10, quality: 10, efficiency: 8 },
      b: { accuracy: 10, quality: 7, efficiency: 9 },
      winner: "a", presented_first: "b",
      verdict: "Output A makes the stopping condition concrete with the last nesting doll. Output B is concise but leaves both technical terms unexplained for a beginner.",
    },
  },
};
