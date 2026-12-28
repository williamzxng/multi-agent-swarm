import { useEffect, useState, type ReactNode } from "react";
import { ChartNoAxesGantt, List, Network, Play, Square } from "lucide-react";
import type { RunEvent } from "../lib/contracts";
import type { Mode } from "../lib/data";
import { handoffs, seconds, status, type Step } from "../lib/trace";
import AgentNetwork from "./AgentNetwork";

const views = { Network, Timeline: ChartNoAxesGantt, Activity: List };
type Selection = { steps: Step[]; stopped: boolean; selected: string | null; select: (label: string) => void };

function Timeline({ steps, selected, select, stopped, elapsed }: Selection & { elapsed: number }) {
  const span = Math.max(1, elapsed);
  return <div className="timeline">
    <div className="time-row muted"><span>Agent</span><span className="flex justify-between">
      {[0, .5, 1].map(f => <span key={f}>{seconds(f * span)}</span>)}
    </span><span>Duration</span></div>
    {steps.map(step => {
      const { start, end, label } = step;
      const state = status(step, stopped);
      const offset = start?.atMs ?? 0;
      const duration = end?.ms ?? Math.max(0, elapsed - offset);
      return <button key={label} className="time-row" onClick={() => select(label)}
        aria-expanded={selected === label} data-status={state}
        title={start ? label + " · " + state + " · Started at " + seconds(offset) : state}>
        <b>{label}</b>
        <span className="track">{start && <span style={{
          left: offset / span * 100 + "%", width: duration / span * 100 + "%",
        }}/>}</span>
        <span>{end || state === "Running" ? seconds(duration) : state}</span>
        <span className="sr-only">{state}{start && " from " + seconds(offset)}</span>
      </button>;
    })}
  </div>;
}

type Props = Selection & { events: RunEvent[]; mode: Mode; children: (elapsed: number) => ReactNode };

export default function RunMonitor({ events, mode, children, ...selection }: Props) {
  const [view, setView] = useState<keyof typeof views>("Network");
  const split = events.some(e=>e.type==="partitions");
  const [replay, setReplay] = useState<number | null>(null);
  const [clock, setClock] = useState(0);
  const { steps, stopped } = selection;
  const last = events.at(-1);
  const complete = stopped || last?.type === "draft" || last?.type === "report";
  const at = last?.atMs ?? 0;
  const elapsed = complete && !stopped ? at : Math.max(at, clock);
  const links = handoffs(events, mode);
  const active = replay === null ? undefined : links[replay];
  const done = steps.filter(s => s.end).length;

  // Anchor the moving clock to the latest server timestamp. Final timings
  // always come from the server, regardless of browser/network delays.
  useEffect(() => {
    if (complete || !last) return;
    const received = performance.now();
    const timer = setInterval(() => setClock(at + performance.now() - received), 100);
    return () => clearInterval(timer);
  }, [last, at, complete]);

  useEffect(() => {
    if (replay === null) return;
    const timer = setTimeout(() => setReplay(replay + 1 < links.length ? replay + 1 : null), 1100);
    return () => clearTimeout(timer);
  }, [replay, links.length]);

  return <div className="monitor">
    <div className="monitor-bar">
      <div role="group" aria-label="Workflow view">
        {Object.entries(views).map(([name, Icon]) =>
          <button key={name} aria-pressed={view === name} onClick={() => {
            setView(name as keyof typeof views);
            setReplay(null);
          }}><Icon size={15}/>{name}</button>)}
      </div>
      <span>{done}/{steps.length} tasks finished · {seconds(elapsed)}</span>
    </div>
    {view === "Network" && <>
      <AgentNetwork {...selection} links={links} active={replay} elapsed={elapsed} complete={complete}/>
      <div className="monitor-caption">
        <span>{active ? <b>{seconds(active.atMs)} · {active.from} → {active.to}</b> :
          links.length ? links.length + (links.length === 1 ? " handoff" : " handoffs") + " · Select an agent to inspect" :
          split ? "Independent groups · Select a Writer to inspect" : complete || mode === "single" ? "No agent handoffs" : "Waiting for the first handoff…"}</span>
        {complete && !!links.length && <button onClick={() => setReplay(active ? null : 0)}>
          {active ? <><Square size={12}/>End replay</> : <><Play size={13}/>Replay</>}
        </button>}
      </div>
    </>}
    {view === "Timeline" && <Timeline {...selection} elapsed={elapsed}/>}
    {view === "Activity" && children(elapsed)}
  </div>;
}
