import { CircleCheck, CircleAlert, Clock3, Download, LoaderCircle, Shuffle, Trophy } from "lucide-react";
import type { Run } from "../src/lib/api";

const statuses = {
  pending: <Clock3/>, running: <LoaderCircle className="spin"/>,
  done: <CircleCheck/>, error: <CircleAlert/>,
};
const axes = ["accuracy", "quality", "efficiency"] as const;

export function Results({ run }: { run: Run }) {
  const card = run.judge.result;
  return (
    <>
      {run.run_id === "preview" && <p className="notice">Preview only · Mock data, no Gemini requests</p>}
      <div className="stages" aria-live="polite">
        {(["a", "b", "judge"] as const).map(key => (
          <span key={key} className={run[key].status}>
            {statuses[run[key].status]}{key === "judge" ? "Judge" : "Agent " + key.toUpperCase()} · {run[key].status}
          </span>
        ))}
      </div>
      <div className="duel outputs">
        {(["a", "b"] as const).map(key => (
          <article key={key} className={"panel " + key}>
            <h3>Output {key.toUpperCase()}</h3>
            {run[key].error ? <p role="alert">{run[key].error.message}</p> :
              <pre dir="auto">{run[key].result ?? "Waiting for output…"}</pre>}
          </article>
        ))}
      </div>
      {run.judge.error && <p className="notice" role="alert">{run.judge.error.message}</p>}
      {card && (
        <article className="panel scorecard">
          <div className="row">
            <h2>Judge’s scorecard</h2>
            <strong><Trophy size={20}/>{card.winner === "tie" ? "Tie" : "Prompt " + card.winner.toUpperCase() + " wins"}</strong>
          </div>
          <table>
            <thead><tr><th>Criteria</th><th>Prompt A</th><th>Prompt B</th></tr></thead>
            <tbody>
              {axes.map(axis => <tr key={axis}><th>{axis}</th><td>{card.a[axis]} / 10</td><td>{card.b[axis]} / 10</td></tr>)}
              <tr><th>Total</th>{([card.a, card.b]).map((scores, i) =>
                <td key={i}>{scores.accuracy + scores.quality + scores.efficiency} / 30</td>)}</tr>
            </tbody>
          </table>
          <p><b>Verdict</b> {card.verdict}</p>
          <div className="order">
            <Shuffle size={17}/> Randomized judge order · {card.presented_first === "a" ? "A → B" : "B → A"}
            {card.winner_rechecked && <span>· Winner rechecked</span>}
            {run.run_id !== "preview" && (
              <a className="save" download={`battle-${run.run_id}.json`}
                href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(run, null, 2))}>
                <Download size={16}/>Save run JSON
              </a>
            )}
          </div>
        </article>
      )}
    </>
  );
}
