import { memo, useState } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { CircleCheck, CircleAlert, Clock3, Download, LoaderCircle, Shuffle, Trophy } from "lucide-react";
import type { Run, Side } from "../src/lib/api";

const statuses = {
  pending: <Clock3/>, running: <LoaderCircle className="spin"/>,
  done: <CircleCheck/>, error: <CircleAlert/>,
};
const axes = ["accuracy", "quality", "efficiency"] as const;

// Keep model content inert. Never request remote images or interpret HTML.
const answerElements: Components = {
  img: ({ alt }) => <span>{alt || "[Image]"}</span>,
  a: ({ children, href }) => <>{children}{href && String(children) !== href && ` (${href})`}</>,
  table: ({ children }) => <div className="answer-table"><table>{children}</table></div>,
};

// A finished answer stays the same while the other stages are polling.
const FormattedAnswer = memo(function FormattedAnswer({ text }: { text: string }) {
  return (
    <div className="answer formatted" dir="auto">
      <Markdown remarkPlugins={[remarkGfm]} components={answerElements}>{text}</Markdown>
    </div>
  );
});

function OutputCard({ side, stage }: { side: Side; stage: Run[Side] }) {
  const [raw, setRaw] = useState(false);
  const title = `Output ${side.toUpperCase()}`;

  return (
    <article className={`panel ${side}`}>
      <div className="row output-heading">
        <h3>{title}</h3>
        {stage.result !== null && (
          <button type="button" aria-label={`Raw text for ${title}`} aria-pressed={raw}
            onClick={() => setRaw(!raw)}>
            Raw
          </button>
        )}
      </div>
      {stage.error && <p className="answer" role="alert">{stage.error.message}</p>}
      {stage.result === null && !stage.error && <p className="answer">Waiting for output…</p>}
      {stage.result !== null && (raw
        ? <pre className="answer raw" dir="auto">{stage.result}</pre>
        : <FormattedAnswer text={stage.result} />
      )}
    </article>
  );
}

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
          <OutputCard key={run.run_id + key} side={key} stage={run[key]} />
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
