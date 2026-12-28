import { applyRule, rulePlanner, sharedCalculation, validateRule } from "./shared-calculation.ts";
import { checkGroup } from "./tools/group-checks.ts";
import { groupMath, grounded as groundedFormula, recover, template, type Rule } from "./group-math.ts";
import { providerLimit } from "./provider-limits.ts";
import { partitions } from "../partitions.ts";
import { mergeAnswers } from "./parallel-answers.ts";
import { arbiter, assignments, differences, resultSummary, operandGaps, independentAnalyst, type Candidate, type Pair } from "./reasoning.ts";
import { chooseRoute } from "../routing.ts";
import { auditedAnalysis, governingRecords } from "./evidence-audit.ts";
import { maxConcurrent, splitSources, identify } from "../data.ts";
import type { Critique, Analysis, Delegation, Output, Report, Research, RunEvent, Task, Usage } from "../contracts.ts";
import { requestedFields } from "./structured-report.ts";
import { measurements } from "./tools/index.ts";
import { reportIssue, resolveReport } from "./report-checks.ts";
import type { Calculation } from "./calculator.ts";
import { anchored, coversDraft, reviewParts, retainSupportedSections } from "./review.ts";
import { analyst, critic, reviser, orchestrator, peerResearcher, researcher, solo, writer, specialise, type Agent } from "./agents.ts";
import { delegate, validPlan } from "./research-tools.ts";
import { createContext } from "./shared-context.ts";
import type { Generate } from "./openai.ts";

type Options = {
  generate: Generate;
  emit: (event: RunEvent) => void;
  signal: AbortSignal;
  example?: boolean;
  // Live routes opt into local full-batch reads. Other callers can still
  // supply a Researcher implementation, e.g. a simulated failure.
  localReads?: boolean;
  // Internal benchmark control. Chat automatically reuses safe common rules.
  forceConcurrentWriters?: boolean;
  stepMs?: number;
  totalMs?: number;
};

function validQuotes({ findings }: Research, sources: ReturnType<typeof identify>) {
  return new Set(findings.map(f => f.id)).size === findings.length &&
    findings.every(f => sources.some(s => s.id === f.id && s.text.includes(f.quote)));
}

function validReferences(points: Analysis["insights"], allowed: number[]) {
  return points.every(({ references }) =>
    new Set(references).size === references.length && references.every(id => allowed.includes(id))
  );
}

export function safeError(error: unknown) {
  const status = (error as { status?: number } | null)?.status;
  if (status === 401) return "OpenAI rejected the key. Check OPENAI_API_KEY in .env.local.";
  if (status === 403) return "OpenAI denied access. Check the project's model access and the key's Responses permissions.";
  if (status === 429) return providerLimit(error);
  if (status === 400 && (error as { code?: string }).code === "invalid_response")
    return "The provider rejected the generated response (400 invalid_response).";
  if (status === 400 || status === 404) return "OpenAI rejected the request. Check the model and structured output settings.";
  // The SDK wraps fetch errors, which in turn wrap the underlying DNS error.
  let cause = error;
  for (let depth = 0; depth < 4 && cause instanceof Error; depth++) {
    if ("code" in cause && (cause.code === "ENOTFOUND" || cause.code === "EAI_AGAIN")) {
      return "DNS lookup failed. The server could not reach OpenAI to check the API key. Check the server’s network access.";
    }
    cause = cause.cause;
  }
  return "Could not complete the model request. Check your connection and try again.";
}

export async function runPipeline({ question, records, mode: requested = "original", revision, focus }: Task, options: Options) {
  const began = performance.now();
  const elapsedMs = () => Math.round(performance.now() - began);
  const { generate, emit: send, signal, stepMs = 45000, totalMs = 110000 } = options;
  const emit = (event: RunEvent) => send({ ...event, atMs: elapsedMs() });
  if (signal.aborted) return;
  const decision = requested === "auto" ? chooseRoute(question, records) : undefined;
  if (decision) emit({ type: "routing", decision });
  const mode = decision?.mode ?? requested;
  const jobs = mode==="parallel" && !options.example ? partitions(question, records) : null;
  const singleGroups = mode==="single" && !options.example && requestedFields(question).length>1 ? partitions(question,records) : null;
  const groups = jobs ?? singleGroups;
  const table = groups ? sharedCalculation(question, records, groups) : undefined;
  const shared = jobs && !options.forceConcurrentWriters ? table : undefined;
  // Hold only calculation failures for the local merge. Transport, permission,
  // citation and schema failures stay explicit and are never filled by peers.
  const invalidMath = new Map<number, Extract<RunEvent,{type:"branch-error"}>>();
  const rules: Rule[] = [];
  const deadline = AbortSignal.timeout(totalMs);
  const reviewed = mode === "reviewed";
  // A single Researcher can inspect up to six records. Longer, multi-step
  // requests need all assigned records checked for potentially linked facts.
  const broad = records.length > 6 && (question.length >= 100 ||
    /\b(?:reconcile|trace|aggregate|combine|deduplicate|cross-reference)\b/i.test(question));
  const peers = reviewed || mode === "decentralised";
  const budget = mode === "single" ? 1 : revision ? 2 : reviewed ? 8 : mode === "orchestrated" ? 6 : mode === "original" ? 3 : 5;
  let calls = 0;
  let invalidRewrite = false;
  let previousDraft: { report: Report; critique: import("../contracts.ts").Critique } | undefined;
  // Searchable tables can span several batches. Read complete supporting rows
  // inside each worker's own assignment so joins do not lose a dependency.
  const catalogue = broad && (peers || mode === "orchestrated")
    ? measurements(question, identify(records).map(({id,text}) => ({id,quote:text}))) : [];
  const fields = requestedFields(question);
  const named = fields.length > 1;
  const keepContext = named && !catalogue.length && (peers || mode === "orchestrated");
  // Full-coverage tasks already rehydrate every assigned record. Reading
  // them locally saves one model call per batch. The Analyst decides scope.
  const localReads = options.localReads && broad && keepContext && (reviewed || mode === "orchestrated")
    && !options.example && !focus?.Researcher;
  const unselected = new Set<number>();
  const related = new Set(catalogue.flatMap(m=>m.references));
  let draftCalculations: Calculation[] = [];
  // Only successful, validated no-match batches can supply background.
  // Do not change a peer's chosen recipient or turn an empty run into a report.
  const background: Research["findings"] = [];

  // A step has no memory. Validate both the shape and the evidence before returning.
  async function runAgent<T extends Output>(
    agent: Agent<T>, input: unknown, grounded: (output: T) => boolean,
    batch?: number, round?: number, evidence: Research["findings"] = [],
    candidateLog?: Calculation[],
  ): Promise<T | null> {
    if (signal.aborted) return null;
    const { name } = agent;
    const step = { name, batch, ...(round && { round }) };
    const started = performance.now();
    const elapsed = () => Math.round(performance.now() - started);
    const stop = AbortSignal.any([signal, deadline, AbortSignal.timeout(stepMs)]);
    let usage: Usage | undefined;
    let retries: number | undefined;
    const calculations: Calculation[] = candidateLog ?? [];
    const fail = (message: string) => {
      if (!signal.aborted) emit({
        type: batch || candidateLog ? "branch-error" : "error", ...step,
        ...(candidateLog && {candidate:true}), ms: elapsed(), usage, retries, message,
      });
      return null;
    };

    if (deadline.aborted) return fail("Time limit reached before this task could start.");
    if (calls >= budget) return fail("This run reached its model call limit.");
    calls++;
    const focused = !options.example && focus?.[name] === true;
    const metrics = jobs || table ? [] : name === "Writer" ? measurements(question,evidence)
      : name === "Analyst" ? measurements(question,(input as Research).findings) : [];
    if (metrics.length) input = { ...(input as object), measurements: metrics };
    emit({ type: "start", ...step, input, ...(focused && { focused }), model: options.example ? "Offline example" : agent.model });
    try {
      stop.throwIfAborted();
      let recovery: string | undefined;
      const completion = await generate(focused ? specialise(agent) : agent, input, stop).catch(error => {
        // Never retry a denied request. For invalid Analyst output only,
        // the local table tools can still provide source-backed observations.
        if (candidateLog || name !== "Analyst" || (!metrics.length && !keepContext) || error?.status !== 400 ||
            error?.code !== "invalid_response" || stop.aborted) throw error;
        if (!metrics.length) {
          // Preserve the full evidence path without inventing an analysis.
          recovery = "Analyst · 400 invalid_response. Passed verified records to the Writer for independent analysis.";
          const references = (input as Research).findings.map(f => f.id);
          return { value: { insights: [{ text: "No analysis available. Original evidence only.", references }] } };
        }
        recovery = "Analyst · 400 invalid_response. Used local measurements from verified findings.";
        const insights = metrics.slice(0,5).map(m=>({ text: m.key + " · " + m.value, references: m.references }));
        return { value: { insights }, usage: undefined, retries: undefined, issue: undefined };
      });
      usage = completion.usage;
      if ("calculations" in completion && completion.calculations) calculations.push(...completion.calculations);
      retries = completion.retries;
      stop.throwIfAborted();
      if (completion.issue) return fail(completion.issue);
      const parsed = agent.outputSchema.safeParse(completion.value);
      if (!parsed.success) return fail("The response failed schema validation (" + parsed.error.issues[0].code + ").");
      if (shared && "expression" in parsed.data) {
        try { validateRule(parsed.data, shared.input, shared.rows[0].math); }
        catch (error) { return fail(reportIssue(error)); }
      }
      if (name === "Researcher" && "findings" in parsed.data) {
        const sources = (input as { sources: ReturnType<typeof identify> }).sources;
        for (const finding of parsed.data.findings) {
          if (finding.quote === "FULL") {
            const source = sources.find(s => s.id === finding.id);
            if (!source) return fail("The selected source was outside this assignment.");
            finding.quote = source.text;
          }
        }
      }
      if (name === "Researcher" && "findings" in parsed.data && (related.size || keepContext)) {
        const sources = (input as { sources: ReturnType<typeof identify> }).sources;
        if (validQuotes(parsed.data, sources) && (!("handoff" in parsed.data) ||
            (parsed.data.handoff === "None") === !parsed.data.findings.length)) {
          const selected = new Set(parsed.data.findings.map(f=>f.id));
          // A single batch cannot tell which rows will join with another.
          // Keep supporting records only from validated, nonempty assignments.
          if (keepContext) {
            for (const source of sources) if (!selected.has(source.id)) unselected.add(source.id);
          }
          if (keepContext && !selected.size) {
            background.push(...sources.map(s => ({ id: s.id, quote: s.text })));
          }
          const includeBatch = keepContext && selected.size > 0;
          parsed.data.findings = sources.filter(s=>includeBatch || related.has(s.id) || selected.has(s.id))
            .map(s=>({id:s.id,quote:s.text}));
          if ("handoff" in parsed.data && parsed.data.handoff === "None" && parsed.data.findings.length) {
            parsed.data.handoff = "Analyst";
            parsed.data.summary = "Additional rows found by the local table scan.";
          }
        }
      }
      // Single can explicitly abstain. Both Writer schemas share all
      // calculator, conflict and reference checks before delivery.
      const output: Output = parsed.data;
      const report = "report" in output ? output.report : "sections" in output ? output : null;
      if ((name === "Writer" || candidateLog) && report) {
        try {
          if (jobs && !grounded(parsed.data)) return fail("A quote or citation could not be verified. This output was discarded.");
          if (jobs && batch && !table) {
            const field = jobs[batch-1].field;
            const checked = checkGroup(question, evidence);
            if (checked && !report.sections[0].text.startsWith(field+"="+checked.value+". ")) {
              const text=field+"="+checked.value+". "+checked.method;
              const references=checked.references;
              report.sections=[{heading:field,text,references}];
              report.summary={text:field,references};
              recovery=field+" · Recomputed from the units and quantities in the cited records.";
            }
          }
          Object.assign(report, resolveReport(report, evidence, calculations));
          if (jobs && batch && !table && calculations.length === 1) {
            const math = groupMath(evidence, question);
            const refs = report.sections[0].references;
            const formula = calculations[0].formula;
            if (math && !/\b(?:duration|members)\(/i.test(formula)) {
              if (!groundedFormula(formula, math, refs)) {
                invalidMath.set(batch,{type:"branch-error",...step,ms:elapsed(),usage,retries,
                  message:"The calculation used a quantity missing from its cited records."});
                return null;
              }
              const expr = template(formula, math, refs);
              if (expr) rules.push({group:math,expr});
            }
          }
          if (named && round === 2 && previousDraft) {
            retainSupportedSections(report, previousDraft.report, previousDraft.critique);
          }
          if (fields.length && (candidateLog || singleGroups || (round===2 && input && typeof input==="object" && "alternative" in input))) {
            resultSummary(report);
          }
          if (!candidateLog && !jobs) draftCalculations = calculations;
        } catch (cause) {
          if (jobs && batch && !table && /invalid expression|single finite result|incompatible sources/.test(reportIssue(cause))) {
            invalidMath.set(batch,{type:"branch-error",...step,ms:elapsed(),usage,retries,message:reportIssue(cause)});
            return null;
          }
          if (round === 2 && previousDraft && !signal.aborted) {
            // An invalid calculation in a replacement cannot erase a verified
            // first draft. Keep the failed step visible and the dispute open.
            invalidRewrite = true;
            emit({ type:"branch-error", ...step, ms:elapsed(), usage, retries, message:reportIssue(cause) });
            return null;
          }
          return fail(reportIssue(cause));
        }
      }
      const verified = grounded(parsed.data);
      if (name === "Critic" && !verified) {
        return fail("The Critic missed a paragraph or changed its citations. The draft could not be cleared.");
      }
      if (!verified) return fail(name === "Orchestrator"
        ? "The plan used an unknown or repeated source ID. No tasks were started."
        : peers && name === "Researcher" ? "Invalid handoff or unverified quote. This assignment was discarded."
        : "A quote or citation could not be verified. This output was discarded.");
      emit({ type: "finish", ...step, output: parsed.data, ms: elapsed(), usage, retries,
        ...(recovery && {recovery}), ...(calculations.length && { calculations }) });
      return parsed.data;
    } catch (error) {
      return fail(stop.aborted ? "Time limit reached. Try a shorter question or dataset." : safeError(error));
    }
  }

  // The planner caps this fan-out at four. Promise.all preserves the
  // requested order. Each call gets only its own globally numbered records.
  if (jobs) {
    emit({type:"partitions",jobs, ...(shared && {sharedRule:true})});
    if (shared) {
      // A single model request returns only the method. Do the inexpensive
      // arithmetic locally, separately binding each row to its own sources.
      const rule=await runAgent(rulePlanner,shared.input,()=>true);
      if (!rule || signal.aborted) return;
      const answers=shared.rows.map((row,i)=>{
        const started=performance.now();
        const step={name:"Writer" as const,batch:i+1};
        const elapsed=()=>Math.round(performance.now()-started);
        emit({type:"start",...step,model:"Local calculator",input:{
          field:row.field,bindings:row.math.inputs,expression:rule.expression,
        }});
        if (deadline.aborted) {
          emit({type:"branch-error",...step,ms:elapsed(),message:"Time limit reached."});
          return null;
        }
        try {
          const {report,calculations}=applyRule(rule,shared.input,row);
          emit({type:"finish",...step,ms:elapsed(),output:report,calculations});
          return report;
        } catch (error) {
          emit({type:"branch-error",...step,ms:elapsed(),message:reportIssue(error)});
          return null;
        }
      });
      return finishGroups(jobs,answers);
    }
    const answers=await Promise.all(jobs.map(({field,ids},i)=>{
      const findings=ids.map(id=>({id,quote:records[id-1]}));
      const assignment = question.replace(/(\b(?:fields?|field names|labels|keys)(?: in paragraph text)?\s*[:—–-]\s*)[^.\n]+/i,
        (_,prefix)=>prefix+field).replace(/\bName=value\b/gi,"the value alone");
      const input = table ? {table:{input:table.input,rows:[table.rows[i]]}}
        : {question:assignment,partition:field,findings:structuredClone(findings)};
      return runAgent(writer,input, r=>
        r.sections.length===1 && r.sections[0].heading===field && r.sections[0].text.startsWith(field+"=") &&
        validReferences([r.summary,...r.sections],ids),i+1,undefined,findings);
    }));
    if (signal.aborted) return;
    // A common method is safe to try only for equivalent inputs and one
    // shared instruction. Never copy another group's values or citations.
    const instruction = question.split(/\b(?:fields?|field names|labels|keys)(?: in paragraph text)?\s*[:—–-]/i)[0];
    const specific = jobs.some(j=>new RegExp("\\b"+j.field+"\\b","i").test(instruction));
    for (const [batch, failure] of invalidMath) {
      const {field,ids}=jobs[batch-1];
      const math=groupMath(ids.map(id=>({id,quote:records[id-1]})),question);
      const fixed=!specific && math && !deadline.aborted && recover(rules,math);
      if (!fixed) { emit(failure); continue; }
      const {formula,result,references}=fixed;
      const section={heading:field,text:field+"="+result+". Calculated from "+formula+".",references};
      const output=writer.outputSchema.safeParse({title:field,summary:{text:field,references},sections:[section]});
      if (!output.success) { emit(failure); continue; }
      answers[batch-1]=output.data;
      emit({type:"finish",name:"Writer",batch,ms:failure.ms,usage:failure.usage,retries:failure.retries,
        output:output.data,calculations:[{formula,result}],recovery:field+" · "+failure.message+
        " Recalculated locally using the same rule on this group's records."});
    }
    return finishGroups(jobs,answers);
  }

  function finishGroups(groups: NonNullable<typeof jobs>, answers:(Report|null)[]) {
    const report=mergeAnswers(answers);
    if (!report) return emit({type:"error",name:"Writer",ms:elapsedMs(),message:"No group returned a valid answer."});
    const findings=groups.flatMap((job,i)=>answers[i] ? job.ids.map(id=>({id,quote:records[id-1]})) : []);
    return emit({type:"report",report,research:{findings},timing:{researchMs:0,totalMs:elapsedMs()}});
  }

  if (mode === "single") {
    const sources = identify(records);
    const findings = sources.map(({ id, text }) => ({ id, quote:text }));
    const ids = sources.map(s=>s.id);
    const groups = singleGroups;
    const input = table ? {table,single:true} : { question, sources, ...(groups && {groups}) };
    const result = await runAgent(solo, input,
      ({report}) => {
        if (!report) return true;
        if (!validReferences([report.summary,...report.sections],ids)) return false;
        return !groups || (groups.length===report.sections.length && groups.every(group=>{
          const section=report.sections.find(s=>s.heading===group.field);
          return !!section && validReferences([section],group.ids);
        }));
      },
      undefined, undefined, findings);
    if (!result || signal.aborted) return;
    if (!result.report) return emit({ type: "empty" });
    emit({ type: "report", report: result.report, research: { findings },
      timing: { researchMs: 0, totalMs: elapsedMs() } });
    return;
  }

  // Give both solvers fresh copies. Only validated reports can reach
  // the Critic. A failed candidate is visible but need not lose its peer.
  async function solveIndependently(context: ReturnType<typeof createContext>, findings: Research["findings"]) {
    const ids = findings.map(f=>f.id);
    const tasks = assignments(fields);
    context.reviewMessage("Server","Writer","Solve the same tasks independently.",ids);
    async function solve(agent: Agent<Report>): Promise<Candidate | null> {
      const calculations: Calculation[] = [];
      const input = {question, findings:structuredClone(findings), tasks:[...tasks], independent:true};
      const result = await runAgent(agent,input, r =>
        validReferences([r.summary,...r.sections],ids) && (!fields.length ||
          (r.sections.length===fields.length && fields.every((key,i)=>
            r.sections[i].heading===key && r.sections[i].text.startsWith(key+"=")))),
        undefined, agent.name==="Writer" ? 1 : undefined, findings, calculations);
      if (!result) return null;
      context.reviewMessage(agent.name==="Writer" ? "Writer" : "Analyst", "Critic",
        result.title, [result.summary,...result.sections].flatMap(s=>s.references));
      return {report:result,calculations};
    }
    const [Analyst,Writer] = await Promise.all([solve(independentAnalyst),solve(writer)]);
    if (signal.aborted) return;
    if (!Analyst && !Writer) {
      emit({type:"error",name:"Writer",round:1,ms:elapsedMs(),message:"Neither independent solution passed validation."});
      return;
    }
    return {Analyst,Writer};
  }

  // An automatic run allows one correction. A human revision is a separate
  // two-call request and never schedules another automatic rewrite.
  async function review(context: ReturnType<typeof createContext>, findings: Research["findings"],
    firstInput: unknown, researchMs: number, excluded = new Set<number>(),
    independent?: { Analyst:Candidate|null; Writer:Candidate|null }) {
    const allowed = findings.map(f => f.id);
    let input = firstInput;

    const rounds = revision ? 1 : 2;
    for (let round = 1; round <= rounds; round++) {
      const author = round === 1 && !revision ? writer : reviser;
      const attempts = round === 1 ? independent : undefined;
      const initial = attempts?.Writer ?? attempts?.Analyst;
      let draft: Report | null = initial ? initial.report : await runAgent(author, input,
        r => validReferences([r.summary, ...r.sections], allowed.filter(id=>round > 1 || !excluded.has(id))), undefined, round, findings);
      if (initial) draftCalculations = initial.calculations;
      if (!draft || signal.aborted) {
        if (previousDraft && invalidRewrite && !signal.aborted) {
          context.reviewMessage("Writer","User","Invalid rewrite. Retained the disputed draft.",allowed);
          emit({type:"draft", ...previousDraft, disputed:true, research:{findings},
            timing:{researchMs,totalMs:elapsedMs()}});
        }
        return;
      }
      let critique: Critique | null;
      let other: Report | undefined;
      if (attempts?.Analyst && attempts.Writer) {
        const candidates: Pair = {Analyst:attempts.Analyst,Writer:attempts.Writer};
        const diff = differences(candidates,fields);
        const possibleGaps = fields.length ? operandGaps(candidates,findings) : [];
        const verdict = await runAgent(arbiter,{question,findings,candidates,...diff,...(possibleGaps.length && {possibleGaps})},
          c => coversDraft(c, reviewParts(candidates[c.selected].report,findings)), undefined, round);
        if (!verdict || signal.aborted) return;
        draft = candidates[verdict.selected].report;
        other = verdict.selected==="Writer" ? candidates.Analyst.report : candidates.Writer.report;
        // Only the selected, citation-bound checks enter the revision API.
        critique = {checks:verdict.checks};
        emit({type:"cross-check",check:{selected:verdict.selected,candidates:2,...diff}});
      } else {
        const parts = reviewParts(draft, findings);
        if (!attempts) context.reviewMessage("Writer", "Critic", draft.title, parts.flatMap(p=>p.references));
        const reviewInput = { question, parts, ...(named && { findings, calculations: draftCalculations }), ...(revision && { note: revision.note }) };
        critique = await runAgent(critic,reviewInput,c=>coversDraft(c,parts),undefined,round);
        if (!critique || signal.aborted) return;
        if (attempts) emit({type:"cross-check",check:{selected:attempts.Writer?"Writer":"Analyst",candidates:1,changed:[],citations:[]}});
      }
      const parts = reviewParts(draft,findings);
      const ids = parts.flatMap(p=>p.references);
      const issues = critique.checks.filter(c => c.verdict === "revise");
      if (issues.length && round < rounds && issues.every(issue => anchored(issue, parts))) {
        context.reviewMessage("Critic", "Writer", issues.map(i => i.reason).join(" "), issues.flatMap(i => i.references));
        previousDraft = { report:draft, critique };
        input = { ...(named ? firstInput as object : {}), question, findings, draft, issues, ...(other && {alternative:other}) };
        continue;
      }
      // A changed verdict on an identical rejected draft is a disagreement.
      const disputed = issues.length > 0 || JSON.stringify(previousDraft?.report) === JSON.stringify(draft);
      context.reviewMessage("Critic", "User", disputed
        ? "Unresolved claims need your attention." : "Citation checks passed. Awaiting your approval.", ids);
      emit({ type: "draft", report: draft, critique, disputed, research: { findings },
        timing: { researchMs, totalMs: elapsedMs() } });
      return;
    }
  }

  if (revision) {
    // A browser submission is untrusted, even if it came from an earlier turn.
    const { findings, draft, note, priorReview } = revision;
    const ids = findings.map(f => f.id);
    if (!reviewed || !validQuotes({ findings }, identify(records)) ||
        (priorReview && !coversDraft(priorReview, reviewParts(draft, findings))) ||
        !validReferences([draft.summary, ...draft.sections], ids)) {
      return emit({ type: "error", name: "Writer", ms: elapsedMs(), message: "The revision evidence could not be verified." });
    }
    const context = createContext(0, message => emit({ type: "message", message }));
    context.closeResearch();
    context.reviewMessage("User", "Writer", note, ids);
    const issues = priorReview?.checks.filter(check => check.verdict === "revise") ?? [];
    return review(context, findings, { question, findings, draft, note, issues }, 0);
  }

  // Only Orchestrated mode spends a call planning. The supervisor sees previews,
  // never a tool registry or the ability to change the server's budgets.
  let plan: Delegation | undefined;
  if (mode === "orchestrated") {
    const catalogue = identify(records).map(({ id, text }) => ({ id, preview: text.slice(0, 160) }));
    const proposal = await runAgent(orchestrator, { question, catalogue },
      p => validPlan(p, records.length));
    if (!proposal || signal.aborted) return;
    plan = delegate(proposal, records, broad);
    emit({ type: "delegation", plan });
  }
  const planningMs = plan ? elapsedMs() : 0;
  const sourcesById = identify(records);
  const batches = plan
    ? plan.assignments.map(a => a.sourceIds.map(id => sourcesById[id - 1]))
    : splitSources(records, mode);

  // Each worker claims the next batch before awaiting any model response.
  // The shared cursor lives only for this request. Each slot has one writer.
  const context = createContext(batches.length, message => {
    if (peers || plan) emit({ type: "message", message });
  });
  let failures = 0;
  let next = 0;
  async function worker() {
    while (next < batches.length && !signal.aborted && !deadline.aborted) {
      const index = next++;
      const sources = batches[index];
      const batch = batches.length > 1 ? index + 1 : undefined;
      if (localReads) {
        const start = performance.now();
        const step = { name: "Researcher" as const, batch };
        emit({ type:"start", ...step, input:{ sources }, model:"Local record read" });
        const result = {
          findings: sources.map(s => ({ id:s.id, quote:s.text })),
          handoff: plan?.route === "direct" ? "Writer" as const : "Analyst" as const,
          summary: "Read all " + sources.length + " assigned records locally.",
        };
        // No model output or shared mutable state enters the assignment.
        emit({ type:"finish", ...step, output:structuredClone(result),
          ms:Math.round(performance.now()-start), usage:{input:0,output:0} });
        context.post(index,result);
      } else if (peers) {
        const input = { question, sources, sharedNotes: context.notes() };
        const result = await runAgent(peerResearcher, input, r =>
          validQuotes(r, sources) && (r.handoff === "None") === (r.findings.length === 0), batch);
        if (result) context.post(index, result);
        else failures++;
      } else {
        const assignment = plan?.assignments[index];
        const input = assignment ? { question, focus: assignment.focus, sources } : { question, sources };
        const result = await runAgent(researcher, input, r => validQuotes(r, sources), batch);
        if (!result) { failures++; continue; }
        const receiver = plan?.route === "direct" ? "Writer" : "Analyst";
        const count = result.findings.length;
        context.post(index, {
          findings: result.findings,
          handoff: result.findings.length ? receiver : "None",
          summary: count ? count + (count === 1 ? " verified passage" : " verified passages") : "No relevant evidence.",
        });
      }
    }
  }

  const concurrency = peers || plan || mode === "parallel" ? Math.min(maxConcurrent, batches.length) : 1;
  await Promise.all(Array.from({ length: concurrency }, worker));
  if (signal.aborted) return;
  const researchMs = elapsedMs() - planningMs;
  if (batches.length === 1 && failures) return; // Already emitted a terminal error.
  if (deadline.aborted) {
    return emit({ type: "error", name: "Researcher", ms: researchMs, message: "Time limit reached during research." });
  }

  // The join waits for every dependency, including failed branches. Overlap
  // is possible only when the supervisor assigns records by topic.
  const inbox = context.closeResearch();
  // Keep the original modes in source order for easy comparisons.
  if (!plan) {
    for (const items of Object.values(inbox)) items.sort((a, b) => a.id - b.id);
  }
  const findings = inbox.all;
  if (!findings.length) {
    if (failures) {
      return emit({ type: "error", name: "Researcher", ms: researchMs,
        message: "Research was incomplete and no verified evidence was available. Check the failed assignments." });
    }
    return emit({ type: "empty" });
  }

  // Keep interactive revisions and specialised measurements on their
  // existing paths. Open questions still go through relevance selection.
  if (reviewed && options.localReads && !options.example && !focus?.Researcher &&
      !failures && !background.length && !measurements(question,findings).length) {
    const answers = await solveIndependently(context,findings);
    if (!answers || signal.aborted) return;
    return review(context,findings,{question,findings},researchMs,new Set(),answers);
  }

  // Different peers can choose different recipients in one run.
  // Direct findings bypass analysis. The Writer cannot cite discarded evidence.
  const writerInput: { question: string; possibleRuleIds?: number[]; fieldEvidence?: Record<string,number[]> } & Partial<Research & Analysis> = { question };
  const excluded = new Set<number>();
  const allowed = inbox.writer.map(f => f.id);
  if (inbox.writer.length) writerInput.findings = inbox.writer;
  // Direct peer handoffs still reach the Writer. When every peer chooses
  // direct, a broad Reviewed task also needs the independent scope check.
  const needsAudit = reviewed && keepContext && broad;
  if (inbox.analyst.length || needsAudit) {
    // Peer batches can miss cross-batch dependencies. The scope audit sees
    // successful assignments only, including the no-match background.
    const audit = keepContext && broad;
    const recordsForAnalysis = audit
      ? [...findings, ...background].sort((a,b)=>a.id-b.id) : inbox.analyst;
    const ids = recordsForAnalysis.map(f => f.id);
    if (needsAudit && !inbox.analyst.length) {
      context.reviewMessage("Server", "Analyst", "Check the scope of direct handoffs before review.", ids);
    }
    const agent = audit ? { ...analyst, outputSchema: auditedAnalysis } : analyst;
    const governing = governingRecords(recordsForAnalysis);
    const analysis = await runAgent<Analysis & { excluded?: number[]; alreadyApplied?: number[] }>(
      agent, { question, findings: recordsForAnalysis, ...(audit && governing.length && { possibleRuleIds: governing }) },
      a => validReferences(a.insights, ids) && [...(a.excluded ?? []), ...(a.alreadyApplied ?? [])].every(id=>ids.includes(id)));
    if (!analysis || signal.aborted) return;
    // Retain verified operands and source chains across lossy summaries.
    // Only evidence accepted by this run's Researchers can reach the Writer.
    const supporting = keepContext || (broad && (plan || peers)) ? inbox.analyst : [];
    if (supporting.length) {
      writerInput.findings = findings;
      allowed.push(...supporting.map(f => f.id));
    }
    writerInput.insights = context.passInsights(analysis, supporting.map(f => f.id)).insights;
    allowed.push(...analysis.insights.flatMap(i => i.references));
    // The scope schema returns one plan per field in the requested order.
    // The Writer must explicitly accept that plan before inheriting its IDs.
    if (audit && analysis.insights.length === fields.length && analysis.excluded) {
      writerInput.fieldEvidence = Object.fromEntries(fields.map((field,i)=>[field,analysis.insights[i].references]));
    }
    const cited = new Set(analysis.insights.flatMap(i=>i.references));
    // A timeline judgement alone cannot hide evidence. Require a temporal
    // marker in that exact source as well as the Analyst's classification.
    for (const id of analysis.alreadyApplied ?? []) {
      const quote = recordsForAnalysis.find(f=>f.id===id)?.quote ?? "";
      if (audit && !governing.includes(id) && !cited.has(id) &&
          /\b(before|earlier|previously|already|prior to|reflected|included in)\b/i.test(quote)) excluded.add(id);
    }
    for (const id of analysis.excluded ?? []) {
      if (audit && unselected.has(id) && !cited.has(id) && !governing.includes(id)) excluded.add(id);
    }
  }

  if (background.length) {
    const seen = new Set(findings.map(f => f.id));
    const extra = background.filter(f => !seen.has(f.id)).sort((a,b) => a.id-b.id);
    findings.push(...extra);
    allowed.push(...extra.map(f => f.id));
    writerInput.findings = findings;
    context.reviewMessage("Server", "Writer", "Cross-check unselected records from completed batches.", extra.map(f => f.id));
  }
  if (keepContext && writerInput.findings) {
    writerInput.findings = writerInput.findings.filter(f=>!excluded.has(f.id)).sort((a,b) => a.id-b.id);
    const rules = governingRecords(writerInput.findings);
    if (rules.length) writerInput.possibleRuleIds = rules;
    if (excluded.size) {
      context.reviewMessage("Server", "Writer", "Set aside after checking scope and the starting point.", [...excluded]);
    }
  }
  if (reviewed) {
    return review(context, findings.filter(f => allowed.includes(f.id)), writerInput, researchMs, excluded);
  }
  const report = await runAgent(writer, writerInput,
    r => validReferences([r.summary, ...r.sections], allowed.filter(id=>!excluded.has(id))), undefined, undefined, findings);
  const timing = { ...(plan && { planningMs }), researchMs, totalMs: elapsedMs() };
  if (report && !signal.aborted) {
    context.complete(report);
    emit({ type: "report", report, research: { findings }, timing });
  }
}
