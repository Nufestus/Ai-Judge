export type Inputs = { task: string; prompt_a: string; prompt_b: string };
export type Side = "a" | "b";
export type Scores = { accuracy: number; quality: number; efficiency: number };
export type JudgeResult = {
  a: Scores;
  b: Scores;
  winner: Side | "tie";
  verdict: string;
  presented_first: Side;
  winner_rechecked?: true;
};

export type Failure = { code: string; message: string };
type Stage<T> =
  | { status: "pending" | "running"; result: null; error: null }
  | { status: "done"; result: T; error: null }
  | { status: "error"; result: null; error: Failure };

export type Run = Inputs & {
  run_id: string;
  status: "running" | "done" | "error";
  a: Stage<string>;
  b: Stage<string>;
  judge: Stage<JudgeResult>;
};
