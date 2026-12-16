import type { Run as ApiRun } from "./modules/types.js";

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
  metadata?: ApiRun["metadata"];
  reliability?: ApiRun["reliability"];
  created_at?: string;
  finished_at?: string | null;
};


function candidateStage(candidate: ApiRun["candidate_a"]): Stage<string> {
  if (candidate.status === "pending" || candidate.status === "running") {
    return { status: candidate.status, result: null, error: null };
  }
  if (candidate.status === "done" && candidate.raw_output !== null) {
    return { status: "done", result: candidate.raw_output, error: null };
  }
  return {
    status: "error",
    result: null,
    error: candidate.error ?? { code: "candidate_error", message: "The candidate returned no output." },
  };
}

function judgeStage(run: ApiRun): Stage<JudgeResult> {
  const { judge, reliability } = run;
  if (judge.status === "pending" || judge.status === "running") {
    return { status: judge.status, result: null, error: null };
  }
  if (judge.status === "done" && judge.scores && judge.verdict && judge.winner && reliability.presented_first) {
    const result: JudgeResult = {
      a: judge.scores.a,
      b: judge.scores.b,
      winner: judge.winner,
      verdict: judge.verdict,
      presented_first: reliability.presented_first === "candidate_a" ? "a" : "b",
    };
    if (judge.winner_rechecked) result.winner_rechecked = true;
    return { status: "done", result, error: null };
  }
  return {
    status: "error",
    result: null,
    error: judge.error ?? { code: "judge_error", message: "The Judge returned no scorecard." },
  };
}

// Adapt API snapshots to the stage shape used by the frontend.
export function toFrontendRun(run: ApiRun): Run {
  let status: Run["status"] = "running";
  if (run.status === "completed") status = "done";
  if (run.status === "partial" || run.status === "failed") status = "error";

  return {
    run_id: run.run_id,
    task: run.task,
    prompt_a: run.prompt_a,
    prompt_b: run.prompt_b,
    status,
    a: candidateStage(run.candidate_a),
    b: candidateStage(run.candidate_b),
    judge: judgeStage(run),
    metadata: run.metadata,
    reliability: run.reliability,
    created_at: run.created_at,
    finished_at: run.finished_at,
  };
}
