import type { CrossCheck, RunEvent, Usage } from "../contracts.ts";
import { estimate } from "../cost.ts";
import { gradeAnswer, gradeFields, type Result, type Scenario, type System } from "../evals.ts";
import type { Calculation } from "./calculator.ts";
import { writer } from "./agents.ts";
import type { Generate } from "./openai.ts";
import { runPipeline } from "./pipeline.ts";

export function gradeTeam(scenario: Scenario, events: RunEvent[]) {
  const plan = events.find(e => e.type === "delegation")?.plan;
  const assigned = [...new Set(plan?.assignments.flatMap(a => a.sourceIds))];
  const required = [...new Set(scenario.facts.flatMap(f => f.sources))];
  const messages = events.filter(e => e.type === "message").map(e => e.message);
  const delegation = scenario.route === null ? undefined :
    plan?.route === scenario.route && required.every(id => assigned.includes(id));

  // Check evidence flow separately from the planner's choice. Even an
  // unnecessarily long route can successfully deliver all required sources.
  function delivered(id: number) {
    const recipient = plan?.route === "analysis" ? "Analyst" : "Writer";
    const research = messages.find(m => m.from.startsWith("Researcher") && m.to === recipient && m.sourceIds.includes(id));
    if (!research) return false;
    if (recipient === "Writer") return true;
    return messages.some(m => m.from === "Analyst" && m.to === "Writer" &&
      m.sequence > research.sequence && m.sourceIds.includes(id));
  }
  const collaboration = required.length ? required.every(delivered) &&
    !events.some(e => e.type === "branch-error") : undefined;
  return { route: plan?.route, assigned, delegation, collaboration,
    messages: messages.map(m => m.from + (m.to === "None" ? " · No handoff" :
      " → " + m.to + " · " + m.sourceIds.join(", "))) };
}

export type ModelTiming = { name:string; startMs:number; endMs:number };
export type EvaluationResult = Result & { groupStrategy?:"shared-rule"|"concurrent-writers"; timings?:ModelTiming[]; crossCheck?: CrossCheck; branchErrors?: string[]; recoveries?: string[]; calculations?: Calculation[]; retries?: number };

export async function evaluate(scenario: Scenario, system: System, generate: Generate, signal: AbortSignal, localReads = false, forceConcurrentWriters = false): Promise<EvaluationResult> {
  const calculations: Calculation[] = [];
  const start = performance.now();
  const { id, question, records } = scenario;
  const timings: ModelTiming[] = [];
  const elapsed = () => Math.round(performance.now() - start);
  const calls: (Usage | undefined)[] = [];
  const events: RunEvent[] = [];
  // Count every attempted call, including failures for which usage is unknown.
  const measured: Generate = async (agent, input, stop) => {
    const index = calls.push(undefined) - 1;
    const timing = { name:agent.name, startMs:elapsed(), endMs:0 };
    timings.push(timing);
    try {
      const result = await generate(agent, input, stop);
      calls[index] = result.usage;
      return result;
    } finally {
      timing.endMs = elapsed();
    }
  };
  let report: Result["report"];
  let review: Result["review"];
  let failure: string | undefined;
  signal.throwIfAborted();
  // Benchmarks and chat share the exact execution path, including routing.
  const mode = system === "swarm" ? "orchestrated" : system;
  await runPipeline({ question, records, mode },
    { generate: measured, localReads, forceConcurrentWriters, signal, emit: e => events.push(e) });
  for (const e of events) {
    if (e.type === "finish" && e.calculations) calculations.push(...e.calculations);
  }
  const crossCheck = events.find(e=>e.type==="cross-check")?.check;
  const last = events.at(-1);
  if (last?.type === "report" || last?.type === "draft") report = last.report;
  if (last?.type === "draft") {
    const drafts = events.filter(e => e.type === "finish").filter(e => e.name === "Writer");
    const firstOutput = drafts.find(d=>d.round===1)?.output ?? events.filter(e=>e.type==="finish")
      .find(e=>e.name==="Analyst" && "sections" in e.output)?.output;
    if (firstOutput && "sections" in firstOutput) {
      const objections = events.flatMap(e => e.type === "finish" && "checks" in e.output
        ? e.output.checks.filter(c => c.verdict === "revise").map(c => c.reason) : []);
      review = { rounds: drafts.some(d=>d.round===2)?2:1, disputed: last.disputed, initial: gradeFields(scenario, firstOutput), objections };
    }
  }
  if (last?.type === "error") failure = last.name + " · " + last.message;
  else if (events.some(e => e.type === "branch-error" && e.name === "Researcher")) failure = "Incomplete research";
  else if (events.some(e => e.type==="partitions") && events.some(e=>e.type==="branch-error")) failure = "Incomplete parallel answers.";
  else if (events.some(e => e.type === "branch-error" && e.name === "Writer" && !e.candidate)) failure = "Invalid rewrite. Retained the disputed draft.";
  else if (last?.type !== "empty" && !report) failure = "Incomplete workflow";
  const decision = events.find(e=>e.type==="routing")?.decision;
  signal.throwIfAborted();
  const ms = Math.round(performance.now() - start);
  // Retain safe pipeline diagnostics even when another worker produced
  // a usable report. Keep the failure policy and score unchanged.
  const branchErrors = events.flatMap(e => e.type === "branch-error"
    ? [e.name + (e.batch ? " " + e.batch : "") + " · " + e.message] : []);
  const split = events.find(e=>e.type==="partitions");
  const prices = calls.map(usage => estimate(writer.model, usage));
  return {
    id, system, model: writer.model, ms, calls: calls.length, report, timings,
    ...(decision && { decision }),
    ...(split && {groupStrategy:split.sharedRule ? "shared-rule" : "concurrent-writers"}),
    ...(crossCheck && {crossCheck}),
    ...(events.some(e => e.type === "finish" && e.recovery) && {
      recoveries: events.flatMap(e => e.type === "finish" && e.recovery ? [e.recovery] : []),
    }),
    ...(branchErrors.length && { branchErrors }),
    ...(calculations.length > 0 && { calculations }),
    outcome: failure ? "error" : report ? "report" : "empty",
    issues: failure ? [failure] : gradeAnswer(scenario, report),
    tokens: calls.every(u => u !== undefined) ? calls.reduce((sum, u) => sum + u.input + u.output, 0) : null,
    usd: prices.every(p => p !== undefined) ? prices.reduce((sum, p) => sum + p, 0) : null,
    ...(scenario.complex && { fields: gradeFields(scenario, failure ? undefined : report), review }),
    ...(system === "swarm" && gradeTeam(scenario, events)),
  };
}
