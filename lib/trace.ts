import type { RunEvent } from "./contracts.ts";
import type { Mode, Name } from "./data.ts";

type Start = Extract<RunEvent, { type: "start" }>;
type End = Extract<RunEvent, { type: "finish" | "branch-error" | "error" }>;
export type Step = { name: Name; label: string; range?: string; task?: string; start?: Start; end?: End };
export type Link = { from: string; to: string; summary: string; atMs: number };

export function status({ start, end, range, name }: Step, stopped: boolean) {
  if (end) return end.type === "finish" ? "Done" : "Failed";
  if (stopped) return start ? "Stopped" : "Skipped";
  return start ? "Running" : range && name === "Researcher" ? "Queued" : "Waiting";
}

export function seconds(ms: number) {
  return (ms / 1000).toFixed(2) + "s";
}

// Follow the event order, even when workers finish out of order. A review
// message uses role names, so resolve them to the calls in that round.
export function independentDrafts(events:RunEvent[]) {
  return events.some(e=>e.type==="start" && e.name==="Analyst" && e.input !== null &&
    typeof e.input==="object" && "independent" in e.input && e.input.independent===true);
}

export function handoffs(events: RunEvent[], mode: Mode) {
  const links: Link[] = [];
  const split = events.find(e=>e.type==="partitions");
  if (split?.sharedRule) {
    return events.flatMap(event => event.type==="start" && event.model==="Local calculator" ?
      [{from:"Analyst",to:"Calculate "+event.batch,summary:"Apply validated rule",atMs:event.atMs??0}] : []);
  }
  const independent = independentDrafts(events);
  let round = 1;
  for (const event of events) {
    const atMs = event.atMs ?? 0;
    if (event.type === "delegation") {
      const jobs = event.plan.assignments;
      jobs.forEach((job, i) => links.push({
        from: "Orchestrator", to: jobs.length === 1 ? "Researcher" : "Researcher " + (i + 1),
        summary: job.focus, atMs,
      }));
    }
    if (event.type === "message") {
      const { from, to, summary } = event.message;
      if (to === "None" || to === "User" || from === "User" || from === "Server") continue;
      if (independent && from.startsWith("Researcher")) {
        for (const solver of ["Analyst","Writer 1"]) links.push({from,to:solver,summary,atMs});
        continue;
      }
      if (mode !== "reviewed") {
        links.push({ from, to, summary, atMs });
        continue;
      }
      const source = from === "Writer" || from === "Critic" ? from + " " + round : from;
      if (from === "Critic") round++;
      const target = to === "Analyst" ? to : to + " " + round;
      links.push({ from: source, to: target, summary, atMs });
    }
    // The three fixed pipelines pass validated results directly, without a mailbox.
    if (event.type === "finish" && ["original", "parallel", "sequential"].includes(mode)) {
      if (event.name === "Researcher" && "findings" in event.output && event.output.findings.length) {
        const from = event.batch ? "Researcher " + event.batch : "Researcher";
        links.push({ from, to: "Analyst", summary: "Verified findings", atMs });
      }
      if (event.name === "Analyst") links.push({ from: "Analyst", to: "Writer", summary: "Insights", atMs });
    }
  }
  return links;
}
