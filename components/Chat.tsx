"use client";

import { useEffect, useRef, useState } from "react";
import { ChartColumn, ArrowUp, ChevronDown, CircleHelp, Database, GitFork, Heart, Lightbulb, Plus, SlidersHorizontal, Square, TrendingDown } from "lucide-react";
import { limits, sample, suggestions, modes, modeLabels, type Focus, type Mode } from "../lib/data";
import type { Revision, RunEvent, Task, Timing } from "../lib/contracts";
import { chooseRoute } from "../lib/routing";
import { readStream } from "../lib/read-stream";
import Usage from "./Usage";
import Review from "./Review";
import RunTiming from "./RunTiming";
import Workflow from "./Workflow";
import ReportView from "./ReportView";
import { Dataset, Help, RoleSettings } from "./Dialogs";

type Turn = Task & { id: number; mode: Mode; events: RunEvent[]; error?: string; previous?: Timing };
const icons = [Lightbulb, TrendingDown, Heart];

type TurnProps = { revise?: (revision: Revision) => void; turn: Turn; offline: boolean; retry?: () => void; compare?: (timing: Timing) => void };
function ConversationTurn({ turn, retry, compare, offline, revise }: TurnProps) {
  const { events, error, question, records } = turn;
  const decision = events.find(e=>e.type==="routing")?.decision;
  const mode = decision?.mode ?? turn.mode;
  const last = events.at(-1);
  const returned = last?.type === "report" || last?.type === "draft";
  const split = events.find(e=>e.type==="partitions");
  const failed = events.filter(e => e.type === "branch-error");
  const candidateFailure = failed.some(e=>e.candidate);
  const failure = error || (last?.type === "error" && last.message);
  return <article>
    <p className="question">{question}</p>
    {turn.revision && <p className="note mb-4"><strong>Your feedback</strong> · {turn.revision.note}</p>}
    {decision && <p className="route-hint"><b>Auto → {modeLabels[decision.mode]}</b> · {decision.reason}</p>}
    {mode !== "auto" && <Workflow revision={!!turn.revision} events={events} records={records} mode={mode} stopped={!!failure || last?.type === "empty"}/>}
    <Usage events={events}/>
    <div aria-live="polite">
      {failed.length > 0 && <div className="note">
        <strong>{candidateFailure ? "Independent draft failed" : returned ? "Partial report" : "Incomplete workflow"}</strong>
        {failed.map(e => <p key={e.name+":"+e.batch+":"+e.round}>{split?.sharedRule ? "Calculation" : e.name} {e.batch} · {e.message}</p>)}
        {returned && <>{candidateFailure ? "The Critic checked the remaining draft." : "Only verified findings from successful assignments are included."}
          {retry && <button className="ml-2 underline font-semibold" onClick={retry}>Retry all</button>}
        </>}
      </div>}
      {last?.type === "draft" && <>
        <RunTiming mode={mode} timing={last.timing} offline={offline}/>
        <Review draft={last} records={records} offline={offline} revise={revise}/>
      </>}
      {last?.type === "report" && <>
        <RunTiming mode={mode} timing={last.timing} offline={offline}
          split={!!split} shared={split?.sharedRule} previous={failed.length || split ? undefined : turn.previous}
          compare={compare && !split && !failed.length && records.length > 1 && (mode === "parallel" || mode === "sequential")
            ? () => compare(last.timing) : undefined}/>
        <ReportView report={last.report} research={last.research} records={records}/>
      </>}
      {last?.type === "empty" && <p className="note">The records did not provide enough evidence. Try a different question or add more sources.</p>}
      {failure && <div role="alert" className="note">
        {failure}
        {retry && <button className="ml-2 underline font-semibold" onClick={retry}>Retry</button>}
      </div>}
    </div>
  </article>;
}

export default function Chat({ offline, model }: { offline: boolean; model:string }) {
  const [modal, setModal] = useState<"help" | "data" | "roles" | null>(null);
  const [focus, setFocus] = useState<Focus>({});
  const customised = Object.values(focus).filter(Boolean).length;
  const [records, setRecords] = useState(sample);
  const [mode, setMode] = useState<Mode>("auto");
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const nextId = useRef(0);
  const active = useRef<AbortController | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const initial = !turns.length;
  const preview = mode === "auto" && draft.trim() ? chooseRoute(draft, records) : null;
  const isSample = records.join("\n") === sample.join("\n");

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    thread.current?.lastElementChild?.scrollIntoView({ block: "start" });
  }, [turns.length]);

  async function ask(question: string, data = records, selectedMode = mode, retry = false, previous?: Timing, revision?: Revision, settings = focus) {
    question = question.trim();
    if (!question || active.current) return;
    const id = nextId.current++;
    const task = { question, records: data, mode: selectedMode, revision, focus: settings };
    if (previous) setMode(selectedMode);
    const before = retry ? turns.slice(0, -1) : turns;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    if (!retry && !previous && !revision) setDraft("");
    const events: RunEvent[] = [];
    function update(error?: string) {
      if (active.current === controller) setTurns([...before, { id, ...task, events: [...events], error, previous }]);
    }
    update();
    try {
      await readStream(task, controller.signal, event => {
        events.push(event);
        update();
      });
    } catch (error) {
      if (controller.signal.aborted) update("Run stopped.");
      else update(error instanceof Error ? error.message : "The connection failed. Please try again.");
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  function reset() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setTurns([]);
    setDraft("");
    setRecords(sample);
    setFocus({});
    field.current?.focus();
  }

  return <div className="shell flex flex-col">
    <header className="flex items-center justify-between">
      <div className="brand flex items-center gap-2"><img src="/icon.svg" alt="" width={37} height={37}/>Swarm</div>
      <nav className="flex items-center gap-3 sm:gap-7">
        <a className="help flex items-center gap-2" href="/evals" target="_blank" rel="noopener" aria-label="Evaluations">
          <ChartColumn size={17}/><span className="hidden sm:inline">Evals</span>
        </a>
        <button className="help flex items-center gap-2" onClick={() => setModal("roles")} aria-label="Agent roles">
          <SlidersHorizontal size={17}/><span className="hidden sm:inline">Agent roles</span>
          {!!customised && <b className="text-accent">{customised}</b>}
        </button>
        <button className="help flex items-center gap-2" onClick={() => setModal("help")} aria-label="How it works">
          <CircleHelp size={17}/><span className="hidden sm:inline">How it works</span>
        </button>
        <button className="new flex items-center gap-2" onClick={reset}><Plus size={17}/>New chat</button>
      </nav>
    </header>
    <main className={initial ? "welcome" : "conversation"}>
      {initial ? <>
        <Workflow key={mode} mode={mode}/>
        <h1>What should we <em>explore?</em></h1>
      </> : <>
        <h1 className="sr-only">Multi-agent chat</h1>
        <div ref={thread}>{turns.map((turn, i) => <ConversationTurn key={turn.id} turn={turn}
          offline={offline}
          revise={busy ? undefined : revision => ask(turn.question, turn.records, "reviewed", false, undefined, revision, turn.focus)}
          retry={busy ? undefined : () => ask(turn.question, turn.records, turn.mode, i === turns.length-1, turn.previous, turn.revision, turn.focus)}
          compare={busy ? undefined : timing => ask(turn.question, turn.records,
            turn.mode === "parallel" ? "sequential" : "parallel", false, timing, undefined, turn.focus)}/>)}</div>
      </>}
      <div className="composer-wrap">
        <form className="composer" onSubmit={e => { e.preventDefault(); void ask(draft); }}>
          <textarea aria-label="Question" ref={field} rows={2} maxLength={limits.question}
            placeholder={initial ? "Ask a question about your data…" : "Ask another question…"}
            value={draft} onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!busy) void ask(draft);
              }
            }}/>
          <div className="composer-actions flex items-center gap-2">
            <button type="button" className="data-button inline-flex items-center gap-2" onClick={() => setModal("data")}>
              <Database size={16}/>{isSample ? "Product feedback" : "Custom data"}<span>{records.length} sources</span><ChevronDown size={15}/>
            </button>
            <label className="mode-picker">
              <GitFork size={16}/>
              <select aria-label="Research mode" value={mode} disabled={busy}
                onChange={e => setMode(e.target.value as Mode)}>
                {modes.map(m => <option value={m} key={m}>{modeLabels[m]}</option>)}
              </select>
              <ChevronDown size={15}/>
            </label>
            {busy ? <button key="stop" type="button" className="send" aria-label="Stop" onClick={() => active.current?.abort()}><Square size={16} fill="currentColor"/></button> :
              <button key="ask" disabled={!draft.trim()} aria-label="Send question" className="send"><ArrowUp size={24} strokeWidth={2.3}/></button>}
          </div>
        </form>
        {preview && !busy && <p className="route-hint" role="status">
          <b>Auto → {modeLabels[preview.mode]}</b> · {preview.mode === "single" ? "1 model step" : preview.mode==="parallel" ? preview.workers+" independent groups" : "Up to 8 model steps"} · {preview.reason}
        </p>}
        {isSample && (initial || (offline && !busy)) && <div className="suggestions flex justify-center flex-wrap">
          {suggestions.map((text, i) => {
            const Icon = icons[i];
            return <button key={text} onClick={() => ask(text)} className="inline-flex gap-2 items-center">
              <Icon size={16}/>{text}
            </button>;
          })}
        </div>}
      </div>
    </main>
    <footer>{offline ? <button className="help" onClick={() => setModal("help")}>
      <b>Example mode</b> · Try a sample question or <u>connect OpenAI</u>
    </button> : <>{model} · Check the cited sources.</>}</footer>
    {modal === "roles" && <RoleSettings focus={focus} offline={offline} close={() => setModal(null)}
      save={next => { setFocus(next); setModal(null); }}/>}
    {modal === "help" && <Help offline={offline} close={() => setModal(null)}/>}
    {modal === "data" && <Dataset records={records} save={data => { setRecords(data); setModal(null); }} close={() => setModal(null)}/>}
  </div>;
}
