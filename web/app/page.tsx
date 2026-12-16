"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, CircleHelp, Dices, History, LoaderCircle, Maximize2, RotateCcw, Shuffle, Swords, Target, X, Zap } from "lucide-react";
import { startRun, getRun, type Inputs, type Run } from "../src/lib/api";
import { examples, preview } from "../src/lib/examples";
import { Hero, Bot, Versus } from "./art";
import { Results } from "./results";

const empty = { task: "", prompt_a: "", prompt_b: "" };
const labels = { task: "Task", prompt_a: "Prompt A", prompt_b: "Prompt B" };
const prompts = ["prompt_a", "prompt_b"] as const;
const titles = { help: "How it works", history: "Battle history", examples: "Load example", ...labels };
type Modal = keyof typeof titles;
type Field = keyof Inputs;

export default function Arena() {
  const [values, setValues] = useState(empty);
  const [validate, setValidate] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLElement>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [history, setHistory] = useState<Run[]>([]);
  const [starting, setStarting] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const busy = starting || (!!id && !error);

  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);

  useEffect(() => {
    if (!id || error) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll(runId: string) {
      try {
        const snapshot = await getRun(runId, controller.signal);
        if (controller.signal.aborted) return;
        setRun(snapshot);
        if (snapshot.status === "running") {
          timer = setTimeout(() => poll(runId), 900);
        } else {
          setHistory(old => [snapshot, ...old].slice(0, 10));
          setId(null);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError((err as Error).message);
      }
    }
    poll(id);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, error]);

  function showResults() {
    requestAnimationFrame(() => results.current?.scrollIntoView({ block: "start" }));
  }

  function load({ task, prompt_a, prompt_b }: Inputs, snapshot: Run | null = null) {
    setValues({ task, prompt_a, prompt_b });
    setModal(null);
    setValidate(false);
    setError("");
    setId(null);
    setRun(snapshot);
    if (snapshot) showResults();
  }

  function edit(field: Field, value: string) {
    setValues({ ...values, [field]: value });
    setError("");
    setId(null);
    setRun(null);
  }

  async function submit() {
    if (busy) return;
    setValidate(true);
    const missing = (Object.keys(values) as Field[]).find(field => !values[field].trim());
    if (missing) {
      document.getElementById(missing)?.focus();
      return;
    }
    setStarting(true);
    setRun(null);
    setId(null);
    setError("");
    try {
      setId(await startRun(values));
      showResults();
    } catch (err) {
      setError((err as Error).message);
      showResults();
    } finally {
      setStarting(false);
    }
  }

  function editor(field: Field, expanded = false) {
    const invalid = validate && !values[field].trim();
    return (
      <>
        <textarea id={expanded ? "expanded" : field} aria-label={labels[field]} dir="auto"
          aria-invalid={invalid} readOnly={busy} value={values[field]}
          onChange={event => edit(field, event.target.value)}
          placeholder={field === "task" ? "Describe the task both prompts should accomplish…" :
            field === "prompt_a" ? "Enter your first prompt…" : "Enter your second prompt…"} />
        <div className="counter">
          {invalid && <span role="alert">{labels[field]} is required.</span>}
          <span>{Array.from(values[field]).length} chars</span>
        </div>
      </>
    );
  }

  return (
    <>
      <header>
        <nav>
          <div className="brand"><span><Zap size={25} fill="currentColor" strokeWidth={2.6}/></span>PrompTrial</div>
          <div className="nav-actions">
            <button type="button" aria-label="Battle history" disabled={busy} onClick={() => setModal("history")}><History/><span>History</span></button>
            <button type="button" aria-label="How it works" onClick={() => setModal("help")}><CircleHelp/><span>How it works</span></button>
          </div>
        </nav>
      </header>
      <main>
        <Hero/>
        <form onSubmit={event => { event.preventDefault(); submit(); }} onKeyDown={event => {
          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); submit(); }
        }}>
          <section className="panel task">
            <div className="row">
              <label htmlFor="task"><Target/>Task</label>
              <button type="button" className="example" disabled={busy} onClick={() => setModal("examples")}>
                <Dices size={18}/>Load example<ChevronDown size={16}/>
              </button>
            </div>
            {editor("task")}
          </section>
          <div className="duel">
            {prompts.map(field => (
              <section className={"panel prompt " + field.slice(-1)} key={field}>
                <div className="row">
                  <label htmlFor={field}><Bot small green={field === "prompt_b"}/>{labels[field]}</label>
                  <button type="button" aria-label={"Expand " + labels[field]} onClick={() => setModal(field)}><Maximize2 size={18}/></button>
                </div>
                {editor(field)}
              </section>
            ))}
            <Versus/>
          </div>
          <div className="actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? <><LoaderCircle className="spin"/>Running battle…</> : <><Swords size={25} strokeWidth={2.5}/>Run Battle</>}
            </button>
            {Object.values(values).some(Boolean) && !busy &&
              <button type="button" className="reset" onClick={() => load(empty)}><RotateCcw size={16}/>Reset</button>}
          </div>
          <div className="reliability"><Shuffle size={16}/>Randomized judge order <b>On</b></div>
        </form>
        <section className="results" ref={results} aria-label="Battle results">
          {error && <div className="notice" role="alert">{error}
            {id && <button onClick={() => setError("")}>Retry connection</button>}
            {!id && <button onClick={() => load(preview, preview)}>Preview with mock data</button>}
          </div>}
          {busy && !run && <p role="status">Starting battle…</p>}
          {run && <Results run={run}/>}
        </section>
      </main>

      <dialog ref={dialog} onCancel={() => setModal(null)} aria-labelledby="dialog-title"
        onClick={event => { if (event.target === dialog.current) setModal(null); }}>
        <div className="dialog-content">
          <div className="row">
            <h2 id="dialog-title">{modal && titles[modal]}</h2>
            <button aria-label="Close" onClick={() => setModal(null)}><X/></button>
          </div>
          {modal === "help" && <>
            <h3>1. Set the task</h3><p>Give both agents the same goal. Use the prompt boxes to try two different sets of instructions.</p>
            <h3>2. Run the battle</h3><p>Two independent calls use the same Gemini model. Each agent sees only its own prompt and the task.</p>
            <h3>3. Compare the results</h3><p>The Judge sees the task and anonymous answers in random order to reduce position bias. It scores correctness, clarity and useful content relative to length.</p>
            <p>Each score is out of 10. The higher total wins, and equal totals tie. Check the raw answers too. AI judges can make mistakes.</p>
          </>}
          {modal === "examples" && <>
            {examples.map(example => <button className="option" key={example.title} onClick={() => load(example)}>
              <b>{example.title}</b>{example.task}
            </button>)}
            <button className="option" onClick={() => load(preview, preview)}><b>Preview a scorecard</b>Explore a completed battle with mock data.</button>
          </>}
          {modal === "history" && <>
            <p>{history.length ? "Recent battles in this tab. Refreshing clears the list." : "No battles yet. Run a battle to see the results here."}</p>
            {history.map(item => <button className="option" key={item.run_id} onClick={() => load(item, item)}>
              <b>{item.task.slice(0, 100)}</b>{item.status === "done" ? "View scorecard" : "View incomplete battle"}
            </button>)}
          </>}
          {(modal === "prompt_a" || modal === "prompt_b") && <>
            {editor(modal, true)}
            <button className="primary" onClick={() => setModal(null)}>Done</button>
          </>}
        </div>
      </dialog>
    </>
  );
}
