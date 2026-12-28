import { useState } from "react";
import { ChevronDown, Check, LoaderCircle } from "lucide-react";
import { focusLabels, maxConcurrent, modeLabels, roles, splitSources, type Mode, type Name } from "../lib/data";
import type { RunEvent } from "../lib/contracts";
import { estimate } from "../lib/cost";
import MessageHistory from "./MessageHistory";
import Mascot from "./Mascot";
import RunMonitor from "./RunMonitor";
import { independentDrafts, seconds, status as stepStatus, type Step } from "../lib/trace";
export { seconds } from "../lib/trace";

function Details({ name, label, start, end, task, range }: Step) {
  const cost = start && estimate(start.model, end?.usage);
  return <div className="details">
    <p><strong>{label}</strong> · {start?.model==="Local calculator" ? "Apply the rule to this group’s values and source IDs." : roles[name]}</p>
    {task && <p>{task} {range && " · " + range}</p>}
    {start?.focused && <p className="text-accent">Focus · {focusLabels[name]}</p>}
    {start && <>
      <p className="muted mt-2">
        {start.model} · {end ? seconds(end.ms) : "Time pending"} · {end?.usage
          ? `${end.usage.input} input + ${end.usage.output} output tokens`
          : cost===0 ? "Local step" : "Usage unavailable"}
        {cost !== undefined && <> · Est. USD ${cost.toFixed(6)}</>}
      </p>
      <h3>Input</h3>
      <pre>{JSON.stringify(start.input, null, 2)}</pre>
      <h3>Validated output</h3>
      {end?.recovery && <p>{end.recovery}</p>}
      {!!end?.retries && <p>Transient retries · {end.retries}</p>}
      {!!end?.calculations?.length && <><h4>Server calculations</h4><pre>{JSON.stringify(end.calculations, null, 2)}</pre></>}
      {end?.type === "finish" ? <pre>{JSON.stringify(end.output, null, 2)}</pre> :
        <p>{end?.message || "No validated output yet."}</p>}
    </>}
  </div>;
}

function Arrow() {
  return <svg className="link" viewBox="0 0 100 40" fill="none" aria-hidden="true">
    <path d="M4 28 Q49 -5 94 25" strokeDasharray="4 7"/>
    <path d="M82 27l13-1-5-12"/>
  </svg>;
}

type Props = { events?: RunEvent[]; stopped?: boolean; records?: string[]; mode?: Mode; revision?: boolean };
export default function Workflow({ events = [], stopped = false, records, mode = "parallel", revision = false }: Props) {
  const [selected, select] = useState<string | null>(null);
  const independent = independentDrafts(events);
  const split = events.find(e=>e.type==="partitions");
  const groups = split?.jobs;
  const shared = split?.sharedRule;
  const crossCheck = events.find(e=>e.type==="cross-check")?.check;
  const single = mode === "single";
  const reviewed = mode === "reviewed";
  const peers = reviewed || mode === "decentralised";
  const messages = events.filter(e => e.type === "message").map(e => e.message);
  const managed = mode === "orchestrated";
  const plan = events.find(e => e.type === "delegation")?.plan;
  const batches = records && !managed ? splitSources(records, mode) : [];
  const multiple = batches.length > 1;

  function step(name: Name, batch?: number, range?: string, round?: number): Step {
    return {
      name, label: round ? name + " " + round : batch ? `${name} ${batch}` : name, range,
      start: events.find((e): e is NonNullable<Step["start"]> => e.type === "start" && e.name === name && e.batch === batch && e.round === round),
      end: events.find((e): e is NonNullable<Step["end"]> =>
        (e.type === "finish" || e.type === "branch-error" || e.type === "error") && e.name === name && e.batch === batch && e.round === round),
    };
  }
  const researchers = multiple ? batches.map((sources, i) => step("Researcher", i + 1,
    sources.length === 1 ? `Source ${sources[0].id}` : `Sources ${sources[0].id}–${sources.at(-1)!.id}`
  )) : [step("Researcher")];
  const analyst = step("Analyst");
  const writer = step("Writer");
  const supervisor = step("Orchestrator");

  // A planned assignment is visible before a worker slot becomes available.
  const tasks: Step[] = [];
  if (managed) tasks.push({ ...supervisor, task: "Choose a team and assign the sources" });
  if (plan) {
    const jobs = plan.assignments.map(({ focus, sourceIds, tool }, i) => ({
      ...step("Researcher", plan.assignments.length > 1 ? i + 1 : undefined,
        (tool === "search" ? "Local search" : "Read") + " · Sources " + sourceIds.join(", ")),
      task: focus,
    }));
    tasks.push(...jobs);
    if (plan.route === "analysis") tasks.push({ ...analyst, task: "Interpret evidence" });
    tasks.push({ ...writer, task: "Write the cited report" });
    for (const task of tasks) {
      if (task.name !== "Analyst" && task.name !== "Writer") continue;
      const needs = plan.dependencies[task.label];
      const waiting = needs.filter(label => !tasks.find(t => t.label === label)?.end);
      task.range = waiting.length && !stopped ? "Waiting for " + waiting.join(", ") : "After " + needs.join(", ");
    }
  }
  if (peers && !revision) {
    for (const job of researchers) {
      const sent = messages.find(m => m.from === job.label);
      const route = sent?.to === "None" ? "No relevant evidence" : independent ? "Shared with both solvers" : sent ? "Sent to " + sent.to : "Choose a recipient";
      tasks.push({ ...job, task: route, range: job.range ?? "Source 1" });
    }
    const senders = (to: "Analyst" | "Writer") => messages.filter(m => m.to === to).map(m => m.from);
    if (independent) {
      tasks.push({ ...analyst, task:"Check constraints backwards", range:"Independent draft" });
    } else if (senders("Analyst").length) {
      tasks.push({ ...analyst, task: "Interpret evidence", range: "From " + senders("Analyst").join(", ") });
    }
    if (!reviewed && (senders("Writer").length || senders("Analyst").length)) {
      const pending = senders("Analyst").length && !senders("Writer").includes("Analyst");
      const owners = [...senders("Writer"), ...(pending ? ["Analyst"] : [])];
      tasks.push({ ...writer, task: "Write the cited report", range: "From " + owners.join(", ") });
    }
  }
  const critic = step("Critic");
  if (reviewed && records) {
    for (const round of [1, 2]) {
      const author = step("Writer", undefined, undefined, round);
      if (round === 2 && !author.start) break;
      const check = step("Critic", undefined, undefined, round);
      const output = check.end?.type === "finish" ? check.end.output : null;
      const issues = output && "checks" in output && output.checks.some(c => c.verdict === "revise");
      tasks.push({ ...author, task: revision ? "Apply your feedback" : round === 1 ? (independent ? "Solve from the original records" : "Prepare the draft") : "Address the Critic’s feedback" });
      tasks.push({ ...check, task: !output ? "Check each cited claim" : issues ? "Changes requested" : "Checks passed" });
    }
  }
  if (groups) {
    if (shared) tasks.push({...analyst,task:"Plan a shared calculation from the column names"});
    groups.forEach(({field,ids},i)=>tasks.push({
      ...step("Writer",i+1,"Sources "+ids.join(", ")), task:field,
      ...(shared && {label:"Calculate "+(i+1)}),
    }));
  } else if (single) tasks.push({ ...writer, task:"Read the supplied records and answer directly" });
  else if (!managed && !peers) tasks.push(...researchers, analyst, writer);
  const current = (records ? tasks : [supervisor, ...researchers, analyst, writer, critic])
    .find(s => s.label === selected);
  const toggle = (label: string) => select(selected === label ? null : label);

  function card(item: Step, elapsed = 0) {
    const { name, label, range, task, end } = item;
    const status = stepStatus(item, stopped);
    return <button key={label} className="agent" aria-expanded={selected === label}
      onClick={() => toggle(label)}>
      <Mascot name={name}/>
      <span className="agent-name inline-flex items-center gap-1">{label}<ChevronDown size={14}/></span>
      {task && <span className="task-text">{task}</span>}
      {range && <span className="range">{range}</span>}
      {records && <span className="status" data-status={status}>
        {status === "Running" && <LoaderCircle className="animate-spin" size={13}/>}
        {status === "Done" && <Check size={14}/>}
        {status}{end ? " · " + seconds(end.ms) : status === "Running" && " · " + seconds(Math.max(0, elapsed - (item.start?.atMs ?? 0)))}
      </span>}
      {end?.usage && <span className="tokens">{end.usage.input + end.usage.output} tokens</span>}
    </button>;
  }

  if (records) {
    return <section aria-label={modeLabels[mode] + " workflow"} className="delegation">
      {groups ? <p className="run-label">{shared ? <><b>Shared calculation</b> · One Analyst · {groups.length} local calculations</>
        : <><b>Parallel</b> · {groups.length} independent Writers · Local merge</>}</p> : single ? <p className="run-label"><b>Single</b> · One Writer · No handoffs</p> : !managed && !peers ? <p className="run-label">
        <b>{modeLabels[mode]}</b> · {multiple ?
          `${batches.length} research tasks · ${mode === "parallel" ? maxConcurrent : 1} at a time` : "1 research task"}
      </p> : peers ? <p className="run-label">
        <b>{modeLabels[mode]}</b> · {revision ? "Your revision" : <>{researchers.length} {multiple ? "Researchers" : "Researcher"}</>} · {reviewed ? "Human approval" : "No supervisor"}
      </p> : <p className="run-label">
        <b>Orchestrated</b> · {plan
          ? <>{plan.route === "direct" ? "Direct summary" : "With analysis"} · {events.filter(e => e.type === "start").length} of {Object.keys(plan.dependencies).length} steps started</>
          : stopped ? "Planning stopped" : "Planning assignments…"}
      </p>}
      <RunMonitor steps={tasks} events={events} mode={mode} stopped={stopped} selected={selected} select={toggle}>
        {elapsed => <div className="task-list">{tasks.map(t => card(t, elapsed))}</div>}
      </RunMonitor>
      {crossCheck && <p className="run-label"><b>Critic chose the {crossCheck.selected} draft</b>
        {crossCheck.candidates===1 ? " · One valid draft" :
          crossCheck.changed.length || crossCheck.citations.length ? <>
            {crossCheck.changed.length>0 && " · Different answers for " + crossCheck.changed.join(", ")}
            {crossCheck.citations.length>0 && " · Different sources for " + crossCheck.citations.join(", ")}
          </> : " · Two independent drafts checked"}
      </p>}
      {current && <Details {...current}/>}
      <MessageHistory messages={messages}/>
    </section>;
  }

  if (mode === "auto" || single) return <section aria-label={modeLabels[mode] + " workflow"}>
    <div className="route-options">
      {card(writer)}
      {!single && <>
        <button className="agent" aria-expanded={selected==="groups"} onClick={()=>toggle("groups")}>
          <span className="team-icons"><Mascot name="Writer"/><Mascot name="Writer"/></span>
          <span className="agent-name inline-flex items-center gap-1">Parallel<ChevronDown size={14}/></span>
        </button>
        <button className="agent" aria-expanded={selected === "team"} onClick={()=>toggle("team")}>
          <span className="team-icons">{([analyst,writer,critic]).map(item=>
            <Mascot name={item.name} key={item.name}/>)}</span>
          <span className="agent-name inline-flex items-center gap-1">Reviewed<ChevronDown size={14}/></span>
        </button>
      </>}
    </div>
    {selected==="groups" && !single && <div className="details">
      <p><b>Parallel</b> · Ask for one answer per record, or label your source lines with groups like [North] and [South] and ask for a result for each group. Matching numeric tables can use one Analyst and local calculations. Other groups use up to four concurrent Writers.</p>
    </div>}
    {selected === "team" && !single && <div className="details">
      <p><b>Reviewed team</b> · Researchers collect evidence. An Analyst interprets it, the Writer drafts an answer and a Critic checks the sources. You decide whether to approve.</p>
    </div>}
    {current && <div className="details"><p><b>Writer</b> · Reads the records, checks calculations and writes a cited answer in one step.</p></div>}
    <p className="peer-caption">{single ? "One Writer reads the sources and answers directly." :
      "Auto picks one Writer, splits independent groups or adds a review."}</p>
  </section>;

  return <section aria-label={`${modeLabels[mode]} workflow`}>
    <div className={managed || reviewed ? "flow team" : "flow"}>
      {managed && <>{card(supervisor)}<Arrow/></>}
      {card(researchers[0])}
      <Arrow/>{card(analyst)}<Arrow/>{card(writer)}
      {reviewed && <><Arrow/>{card(critic)}</>}
    </div>
    {current && <Details {...current}/>}
    {reviewed && <p className="peer-caption">The Critic checks each citation. You decide whether to approve the draft.</p>}
    {mode === "decentralised" && <p className="peer-caption">Researchers choose who gets their evidence. Simple facts can go straight to the Writer.</p>}
  </section>;
}
