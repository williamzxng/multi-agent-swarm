"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronDown, Download, Play, Square } from "lucide-react";
import Mascot from "../../components/Mascot";
import transferRun from "../../eval-results/transfer-final.json";
import transferFirst from "../../eval-results/transfer-first.json";
import generalRun from "../../eval-results/holdout-final.json";
import holdoutRun from "../../eval-results/holdout-first.json";
import blindResults from "../../eval-results/swarm-blind-first.json";
import regressionResults from "../../eval-results/swarm-audit-rerun.json";
import citationRun from "../../eval-results/citation-followup.json";
import timingFirst from "../../eval-results/citation-timing.json";
import timingAmended from "../../eval-results/citation-timing-amended.json";
import timingScope from "../../eval-results/citation-timing-scope.json";
import twoLive from "../../eval-results/divisible-two-live.json";
import fixedParallel from "../../eval-results/divisible-live-fix.json";
import splitRetry from "../../eval-results/divisible-second.json";
import divisibleRun from "../../eval-results/divisible-36.json";
import unseenRun from "../../eval-results/unseen-36.json";
import reasoningRun from "../../eval-results/reasoning-36.json";
import autoRun from "../../eval-results/auto-36.json";
import { structuredPass } from "../../lib/structured-audit";
import scaleRun from "../../eval-results/swarm-scale-first.json";
import matched from "../../eval-results/lean-matched.json";
import { chooseRoute } from "../../lib/routing";
import { modeLabels } from "../../lib/data";
import { unseen36 } from "../../lib/unseen";
import { divisible36, divisibleSchedule, strategies } from "../../lib/divisible";
import DivisibleResults from "./DivisibleResults";
import UnseenResults from "./UnseenResults";
import ReasoningResults from "./ReasoningResults";
import { asRoutes, pairedSchedule } from "../../lib/reasoning-comparison";
import AutoComparison from "./AutoComparison";
import PairedResults from "./PairedResults";
import { usageEstimate } from "../../lib/paired";
import { citationCases } from "../../lib/citation-cases";
import { scale } from "../../lib/scale";
import { blind } from "../../lib/blind";
import { regression } from "../../lib/regression";
import { transfer } from "../../lib/transfer";
import { holdout } from "../../lib/holdout";
import { challenges, evidenceCases } from "../../lib/challenges";
import { scenarios as basic, systems as pair, challengeSystems, systemNames, totals, type System } from "../../lib/evals";
import type { EvaluationResult as Result } from "../../lib/server/evaluate";
import { seconds } from "../../lib/trace";
import quantitativeBefore from "../../eval-results/after-quantitative.json";
import evidenceBefore from "../../eval-results/after-evidence.json";
import quantitativeAfter from "../../eval-results/reliability-quantitative.json";
import evidenceAfter from "../../eval-results/reliability-evidence.json";
import "./evals.css";

function Comparison({ before, after }: { before: Result[]; after: Result[] }) {
  const cases = before.length / challengeSystems.length;
  const rows = [
    ["Values / " + cases * 3, (r:Result) => r.fields!.correct],
    ["With sources / " + cases * 3, (r:Result) => r.fields!.cited],
    ["Full passes / " + cases, (r:Result) => Number(!r.issues.length)],
    ["Errors", (r:Result) => Number(r.outcome === "error")],
  ] as const;
  return rows.map(([label, metric]) => <tr key={label}><th>{label}</th>
    {challengeSystems.map(system => {
      const count = (results:Result[]) => results.reduce((sum,r)=>sum+(r.system === system ? metric(r) : 0),0);
      return <th key={system}>{count(before)} → {count(after)}</th>;
    })}</tr>);
}

const price = (usd: number | null) => usd === null ? "Unknown" : "$" + usd.toFixed(5);
const score = (results: Result[], field: "delegation" | "collaboration") => {
  const graded = results.filter(row => row[field] !== undefined);
  return graded.length ? graded.filter(row => row[field]).length + "/" + graded.length : "—";
};

function Summary({ system, results }: { system: System; results: Result[] }) {
  const rows = results.filter(row => row.system === system);
  const stats = totals(rows);
  const cost = usageEstimate(rows);
  const fields = rows.flatMap(r => r.fields ? [r.fields] : []);
  const available = fields.reduce((sum, f) => sum + f.total, 0);
  const metric = (key: "correct" | "cited") => fields.reduce((sum, f) => sum + f[key], 0) + "/" + available;
  return <section className="scorecard">
    <div className="flex gap-2 items-center">
      <Mascot name={system === "single" ? "Writer" : system === "reviewed" ? "Critic" : "Orchestrator"}/>
      <h2>{systemNames[system]}</h2>
    </div>
    <div className="tally">{stats.count ? stats.passed + "/" + stats.count : "—"} <span>passed</span></div>
    <dl>{Object.entries({
      ...(available ? { "Correct values": metric("correct"), "With sources": metric("cited") } : {}),
      Completed: stats.count ? stats.completed + "/" + stats.count : "—",
      "Avg. time": stats.count ? seconds(stats.meanMs) : "—",
      "Model steps": stats.calls,
      "Retries": rows.reduce((n, r) => n + (r.retries ?? 0), 0),
      "Total tokens": stats.tokens?.toLocaleString("en-US") ?? "Unknown",
      [cost.missing ? "USD reported" : "Est. USD"]: stats.count ? price(cost.usd) : "—",
      [cost.missing ? "Partial / pass" : "USD / pass"]: stats.passed ? price(cost.perPass) : "—",
    }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}

function Answer({ row }: { row: Result }) {
  return <section className="eval-answer">
    <h3>{systemNames[row.system]}</h3>
    {row.decision && row.system==="auto" && <p><b>{modeLabels[row.decision.mode]}</b> · {row.decision.reason}</p>}
    <p className="muted">{seconds(row.ms)} · {row.calls} {row.calls === 1 ? "call" : "calls"} · {row.tokens ?? "Unknown"} tokens · {price(row.usd)} · {row.retries ?? 0} retries</p>
    {row.timings && <p className="muted">{row.timings.map(t=>t.name+" "+seconds(t.startMs)+"–"+seconds(t.endMs)).join(" · ")}</p>}
    {row.branchErrors?.map((error,i)=><p className="text-accent" key={i}>{error}</p>)}
    {row.recoveries?.map(message=><p key={message}>{message}</p>)}
    {!!row.calculations?.length && <details><summary>Server calculations</summary>
      {row.calculations.map(({ formula, result }, i) => <p key={i}><code>{formula} = {result}</code></p>)}
    </details>}
    {row.fields && <p><b>{row.fields.correct}/{row.fields.total}</b> values correct · {row.fields.cited} with all required sources</p>}
    {row.crossCheck && <p>Critic selected {row.crossCheck.selected} from {row.crossCheck.candidates} valid draft(s).
      {row.crossCheck.candidates === 2 && <> Value differences · {row.crossCheck.changed.join(", ") || "none"}. Citation differences · {row.crossCheck.citations.join(", ") || "none"}.</>}</p>}
    {row.review && <p>{row.crossCheck?.candidates===2 ? "Writer draft" : "First draft"} · {row.review.initial.correct} correct, {row.review.initial.cited} fully cited · {row.review.rounds === 2 ? "Rewritten" : "No rewrite"} · {row.review.disputed ? "Disputed" : "Cleared by Critic"}</p>}
    {row.review?.objections.map((reason, i) => <p className="muted" key={i}>Critic · {reason}</p>)}
    {row.issues.map(issue => <p key={issue} className="text-accent">{issue}</p>)}
    {row.report && <>
      <b>{row.report.title}</b>
      {[row.report.summary, ...row.report.sections].map((part, i) =>
        <p key={i}>{part.text} <strong>[{part.references.join(", ")}]</strong></p>)}
    </>}
    {row.outcome === "empty" && <p>No relevant evidence found.</p>}
    {row.system === "swarm" && <>
      <p><b>Plan</b> · {row.route ?? "Unavailable"} · Sources {row.assigned?.join(", ") || "—"}</p>
      {row.delegation !== undefined && <p>Delegation {row.delegation ? "passed" : "failed"} · Handoffs {row.collaboration ? "passed" : "failed"}</p>}
      {row.messages?.map((message, i) => <div className="muted" key={i}>{message}</div>)}
    </>}
  </section>;
}

export default function Benchmark({ live, model, suite }: { live: boolean; model: string; suite?: string }) {
  const evidence = suite === "evidence";
  const isTransfer = suite === "transfer";
  const citations = suite === "citations";
  const auto = suite === "auto";
  const newCases = suite === "unseen";
  const retrySplit = suite === "divisible-second";
  const followup = suite === "divisible";
  const latestSplit = followup || suite === "divisible-reliability";
  const divisible = retrySplit || latestSplit || suite === "divisible-first";
  const controls = (divisibleRun.results as Result[]).filter(r=>(r.decision?.mode ?? r.system)!=="parallel");
  const reasoning = divisible || newCases || suite === "reasoning";
  const large = reasoning || auto || suite === "scale";
  const unseen = large || suite === "blind";
  const testing = citations || unseen || suite === "regression";
  const fresh = testing || isTransfer || suite === "holdout";
  const complex = fresh || evidence || suite === "complex";
  const scenarios = divisible ? divisible36 : newCases ? unseen36 : citations ? citationCases : large ? scale : unseen ? blind : testing ? regression : isTransfer ? transfer : fresh ? holdout : evidence ? evidenceCases : complex ? challenges : basic;
  const systems: readonly System[] = divisible ? [...strategies,"auto"] : reasoning ? ["single","reviewed","auto"] : auto ? ["auto"] : complex ? challengeSystems : pair;
  const previous = scaleRun.results as Result[];
  // Every expanded case qualifies for local reads. A reviewed case can
  // have an Analyst, a Writer, a Critic and one revision with a recheck.
  const maxSteps = divisible ? divisible36.reduce((n,s)=>n+s.facts.length,0) : reasoning ? 6 * scale.length : auto ? scale.reduce((n,s)=>n+(chooseRoute(s.question,s.records.length).mode==="single" ? 1 : 5),0)
    : scenarios.length * (large || citations ? 9 : complex ? 15 : 7);
  // Rotate the first system, giving each the same number of starts.
  const schedule = divisible ? divisibleSchedule() : reasoning ? pairedSchedule(scenarios) : scenarios.flatMap((scenario, index) => {
    const first = (index + (large ? Math.floor(index / 3) : 0)) % systems.length;
    const order = [...systems.slice(first), ...systems.slice(0, first)];
    return order.map(system => ({ scenario, system }));
  });
  // Use the new attempts for both IDs regardless of score. Keep the full run available separately.
  const checks = twoLive.results as Result[];
  const parallelRows = (fixedParallel.results as Result[]).map(row =>
    followup ? checks.find(check => check.id === row.id) ?? row : row);
  const snapshot = latestSplit ? {results:[...controls,...parallelRows]} : retrySplit ? splitRetry : divisible ? divisibleRun : newCases ? unseenRun : reasoning ? reasoningRun : auto ? autoRun : citations ? citationRun : large ? scaleRun : unseen ? matched : testing ? regressionResults : isTransfer ? transferRun : fresh ? generalRun : evidence ? evidenceAfter : quantitativeAfter;
  const baseline = citations ? {results:[...matched.results,...scaleRun.results].filter(row=>citationCases.some(s=>s.id===row.id))} : unseen ? blindResults : testing ? {
    results: [...generalRun.results, ...transferRun.results].filter(row => regression.some(s=>s.id===row.id))
  } : isTransfer ? transferFirst : fresh ? holdoutRun : evidence ? evidenceBefore : quantitativeBefore;
  const [recorded, setRecorded] = useState(complex);
  const [results, setResults] = useState<Result[]>(complex ? snapshot.results as Result[] : []);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const finished = results.length === schedule.length;
  const active = busy && !fresh ? schedule[results.length] : undefined;
  const comparisons = reasoning ? asRoutes(results) : results;
  const total = totals(results);
  const reuse = divisible && (!recorded || latestSplit || retrySplit);
  const billed = recorded && followup ? checks : reuse ? results.filter(r=>(r.decision?.mode ?? r.system)==="parallel") : results;
  const cost = usageEstimate(billed);

  async function run() {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setRecorded(false);
    const start = finished ? 0 : results.length;
    const seed = start ? results : divisible ? controls : [];
    if (!start) setResults(seed);
    const prior = seed.filter(r=>(r.decision?.mode ?? r.system)==="parallel");
    let spent = prior.reduce((sum,r)=>sum+(r.usd ?? 0),0);
    setBusy(true);
    setNotice("");
    try {
      // Completion order can differ from launch order. Resume by identity.
      const pending = schedule.filter(({ scenario, system }) =>
        !seed.some(r => r.id === scenario.id && r.system === system));
      async function worker() {
        while (pending.length && !current.signal.aborted) {
          const { scenario, system } = pending.shift()!;
          if (divisible && (prior.some(r=>r.usd===null) || spent+0.01*scenario.facts.length>0.25)) {
            setNotice("Paused because usage is missing or the next workflow could exceed the US$0.25 estimate.");
            break;
          }
          const response = await fetch("/api/evals", { method: "POST", signal: current.signal,
            headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: scenario.id, system }) });
          if (!response.ok) throw new Error();
          const row: Result = await response.json();
          current.signal.throwIfAborted();
          setResults(previous => [...previous, row]);
          spent += row.usd ?? 0;
          const limit = [...row.issues, ...(row.branchErrors ?? [])].find(issue => /OpenAI.*(?:credit|rate limit|quota|usage limit)/i.test(issue));
          if (limit || (divisible && row.usd===null)) {
            pending.length=0;
            setNotice("Test paused. " + (limit ?? "Missing usage data."));
            break;
          }
          if (!fresh && row.outcome === "error") {
            setNotice("A workflow failed. Check its details below. The failed result is included in the score.");
            break;
          }
        }
      }
      await Promise.all(Array.from({ length: divisible ? 1 : large ? 5 : fresh ? 3 : 1 }, worker));
    } catch {
      const stopped = current.signal.aborted;
      current.abort();
      setNotice(stopped ? "Stopped. The interrupted workflow may still incur charges." :
        "The request failed. Resume to retry the interrupted workflow.");
    } finally {
      setBusy(false);
      controller.current = null;
    }
  }

  return <main className={divisible ? "evaluations complex divisible" : complex ? "evaluations complex" : "evaluations"}>
    <div className="flex items-center justify-between">
      <a href="/" className="inline-flex gap-2 items-center help"><ArrowLeft size={16}/>Swarm</a>
      <span className="muted">{recorded ? results[0].model : model} · {scenarios.length} cases</span>
    </div>
    <h1>{divisible ? <>Is splitting the work <em>faster?</em></> : newCases ? <>Does the swarm <em>generalise?</em></> : reasoning ? <>Does independent <em>review help?</em></> : auto ? <>When to <em>use a team</em></> : <>One agent or <em>a swarm?</em></>}</h1>
    <div className="suite-links">
      <a aria-current={!complex ? "page" : undefined} href="/evals">Standard</a>
      <a aria-current={suite === "complex" ? "page" : undefined} href="/evals?suite=complex">Quantitative</a>
      <a aria-current={evidence ? "page" : undefined} href="/evals?suite=evidence">Evidence</a>
      <a aria-current={suite === "holdout" ? "page" : undefined} href="/evals?suite=holdout">Holdout</a>
      <a aria-current={isTransfer ? "page" : undefined} href="/evals?suite=transfer">Fresh cases</a>
      <a aria-current={suite === "regression" ? "page" : undefined} href="/evals?suite=regression">Prior misses</a>
      <a aria-current={suite === "blind" ? "page" : undefined} href="/evals?suite=blind">Original 12</a>
      <a aria-current={suite === "scale" ? "page" : undefined} href="/evals?suite=scale">Expanded 36</a>
      <a aria-current={auto ? "page" : undefined} href="/evals?suite=auto">Auto routing</a>
      <a aria-current={suite==="reasoning" ? "page" : undefined} href="/evals?suite=reasoning">Reasoning</a>
      <a aria-current={newCases ? "page" : undefined} href="/evals?suite=unseen">Unseen 36</a>
      <a aria-current={divisible ? "page" : undefined} href="/evals?suite=divisible">Parallel 36</a>
      <a href="/evals?suite=luna-final">Luna · final 36</a>
      <a href="/evals?suite=luna-fresh">Luna · first holdout</a>
      <a href="/evals?suite=luna">Luna · previous 36</a>
      <a href="/evals?suite=deep-split">Complex split 36</a>
      <a aria-current={citations ? "page" : undefined} href="/evals?suite=citations">Citations</a>
    </div>
    {fresh && !divisible && <p>{scenarios.length} cases. Up to {large ? "five" : "three"} workflows run at a time. Timings include contention.</p>}
    {large && !divisible && !newCases && !auto && <p>Quantities, decisions and reconciliation each have 12 questions. Local reads are free. The estimates cover workflows with complete usage data, including rewrites.</p>}
    <p>{divisible ? "Each question has two, three or four separate groups. Single handles them together. Parallel gives each group its own Writer. Reviewed solves the whole question twice and checks it. We run Auto in place of its chosen route to save one paid workflow per case." : newCases ? "Independent questions, dependent calculations and decisions under constraints. Each case runs Auto and the other route once. Auto shares its answer with the route it chose. A new run makes paid API calls." : reasoning ? "Two runs per question. Auto picks one route and we test the other separately. Reviewed uses two independent drafts and a Critic. These are the same 36 known cases. Running the benchmark makes paid API calls." : auto ? "Auto runs once per question. Compare it with the saved Single and Reviewed runs. Each case below shows the route and both reports." : complex ? "Compare a single Writer, an Orchestrator-led team and a team with a Critic on multi-step problems. Each answer has three independently checked values." :
      "Compare one Writer with an Orchestrator-led team on the same fictional records. Each system gets one attempt per question."}</p>
    {divisible && !recorded && <p className="note">Only concurrent Writers run live on {model}. Single and Reviewed reuse saved GPT-5.4 mini controls. Differences can reflect both the model and workflow.</p>}
    {recorded && divisible && <div className="note">
      <b>{followup ? "Two live rechecks · 29 December 2026" :
        (latestSplit ? "Reliability rerun" : retrySplit ? "Format retry" : "First unseen run") + " · 28 December 2026"}</b>
      <p>{followup ? "Quilt stock and Daily travel both passed. The table combines those two new attempts with the other 34 saved Parallel results and the original controls. The last full Parallel run scored 34/36." :
        latestSplit ? "Parallel improved from 11 to 34 passes. Only Parallel was rerun, one workflow at a time, with concurrent Writers. Single and Reviewed use the original results. Later offline fixes are excluded." :
        retrySplit ? "Parallel ran with up to three workflows at once. Ten received HTTP 429 errors. Costs are partial." :
        "Up to four workflows ran at once. Invalid formulas caused 25 Parallel failures."}</p>
      <a className="underline" href="/evals?suite=divisible-first">First run</a> · <a className="underline" href="/evals?suite=divisible-second">Format retry</a> · <a className="underline" href="/evals?suite=divisible-reliability">Reliability rerun</a> · <a className="underline" href="/evals?suite=divisible">Two live rechecks</a>
    </div>}
    {recorded && newCases && <p className="note">First live results on 36 new questions · 28 December 2026. Results include every failure. Each mode is scored on all 36 cases. The total below counts only the 72 unique workflows. Repeating these questions will test known cases.</p>}
    {recorded && reasoning && !divisible && !newCases && <p className="note">The three Reviewed runs scored 31, 32 and 35 out of 36. Each used the same fresh Single controls. The last run passed all 36 field checks. On Elevation survey, the text grader read the first number in 175+126 as a second answer. Auto used the team eight times. Batch loads varied.</p>}
    {recorded && auto && <div className="note"><b>Auto rerun · 28 December 2026</b>
      <p>Same questions, model and scoring rules. The earlier benchmark preceded the citation fixes. Running again makes paid API calls for Auto only.</p></div>}
    {recorded && !auto && !reasoning && testing && <div className="note">
      <b>{citations ? "Citation follow-up" : large ? "Expanded 36 · first attempts" : unseen ? "Original 12 · cost rerun" : "Prior misses · matched rerun"} · 28 December 2026</b>
      <p>{citations ? "These three questions exposed missing citations on correct answers. We tested all three systems again after adding shared evidence for comparisons." :
        large ? "The code, cases and grader were fixed before the first run. Each system had one attempt per question. The teams used more model calls. Later citation checks are separate." :
        unseen ? "On the same 12 questions, model calls fell from 155 to 83 and estimated cost fell from $0.30941 to $0.24009. This run preceded the final changes to linked decisions." :
        "These four questions account for every failure in the two previous final runs. We used them to improve the agents. The comparison below includes all three systems."}</p>
      <p>{total.passed} of {total.count} reports passed. Workflow errors · {total.count - total.completed}. Expand any case to inspect answers and citations. Running again makes paid API calls.</p>
    </div>}
    {recorded && fresh && !testing && <div className="note">
      <b>{isTransfer ? "Fresh cases · rerun" : "Holdout rerun"} · 28 December 2026 · gpt-5.4-mini</b>
      <p>{isTransfer ? "The first run on these unseen cases passed 18 of 27. We used the misses to improve the pipeline before retesting. " : "The original run passed 8 of 27. The next two runs passed 18 and 24. "}
        {total.passed} of {total.count} reports passed with all required sources. {total.count - total.completed} workflow errors.</p>
      <p>All three systems used the same model, calculator and scoring rules in the final run. No specialised measurements matched these records. Expand a case to inspect the report. Running again makes paid API calls.</p>
    </div>}
    {recorded && !fresh && <div className="note">
      <b>Reliability rerun · 28 December 2026 · gpt-5.4-mini</b>
      <p>All {snapshot.results.length} workflows passed. The Critic disputed {snapshot.results.filter(r=>r.review?.disputed).length} correct drafts. Disputed answers still need human review.</p>
      <p>All systems used the same local tools for these record formats. The agents selected measurements. The server supplied their values and citations.</p>
      <p>Expand a case below to inspect the answers. Running again starts a new paid evaluation.</p>
    </div>}
    {complex && !large && <details className="recorded" open={recorded}>
      <summary>Before and after · saved results</summary>
      <p>Correct values out of three per case. Errors score zero. A full pass also requires all supporting citations.</p>
      <table>
        <thead><tr><th>Case</th><th>Single</th><th>Orchestrated</th><th>Reviewed</th></tr></thead>
        <tbody>
          {scenarios.map(scenario => <tr key={scenario.id}><td>{scenario.label}</td>
            {challengeSystems.map(system => {
              const scoreFor = (rows:Result[]) => {
                const row = rows.find(r=>r.id === scenario.id && r.system === system)!;
                return row.outcome === "error" ? "Error" : row.fields!.correct;
              };
              return <td key={system}>{scoreFor(baseline.results as Result[])} → {scoreFor(snapshot.results as Result[])}</td>;
            })}
          </tr>)}
          <Comparison before={baseline.results as Result[]} after={snapshot.results as Result[]}/>
        </tbody>
      </table>
      <p>{citations ? "The original roster case came from the cost rerun. The other two came from the expanded benchmark. The results on these known cases are separate from the unseen scores." :
        "Both runs used the same questions, records, model and grader. Failed attempts may end early."}</p>
    </details>}
    {citations && <details className="recorded">
      <summary>Separate race timing check · three iterations</summary>
      <p>The earlier Orchestrated report lost the original times after a partial correction. The first two Reviewed follow-ups included warmups in the calculations. The final version flags potential practice data and preserves the original records.</p>
      <table>
        <thead><tr><th>Fully cited values</th><th>Single</th><th>Orchestrated</th><th>Reviewed</th></tr></thead>
        <tbody>{([["Initial",timingFirst],["Correction reminder",timingAmended],["Practice flag",timingScope]] as const).map(([label,run])=>
          <tr key={label}><td>{label}</td>{challengeSystems.map(system=>
            <td key={system}>{run.results.find(r=>r.system===system)?.fields.cited}/3</td>)}</tr>)}
        </tbody>
      </table>
    </details>}
    {citations && <details className="recorded">
      <summary>Separate wind farm check · supporting claims</summary>
      <p>All three original reports passed the numerical checks. The Reviewed explanation lacked sources for a farm’s status. After raising the direct citation limit, its new summary and generation paragraph both cite the status and the earlier observation. This follow-up is excluded from the expanded scores.</p>
    </details>}
    {!complex && <details className="recorded">
      <summary>View the live test from 28 December 2026</summary>
      <p>Both systems passed all six cases using gpt-5.4-mini. The single agent averaged 1.44 s and cost an estimated US$0.00531 in total. The swarm averaged 4.40 s and cost US$0.01401.</p>
      <table>
        <thead><tr><th>Case</th><th>Single</th><th>Swarm</th><th>Swarm calls</th></tr></thead>
        <tbody>
          <tr><td>Exact lookup</td><td>1.52 s</td><td>3.63 s</td><td>3</td></tr>
          <tr><td>Cross-source comparison</td><td>1.42 s</td><td>4.22 s</td><td>5</td></tr>
          <tr><td>Untrusted record</td><td>1.24 s</td><td>3.49 s</td><td>4</td></tr>
          <tr><td>Causal reasoning</td><td>1.97 s</td><td>6.02 s</td><td>5</td></tr>
          <tr><td>Different populations</td><td>1.25 s</td><td>7.07 s</td><td>6</td></tr>
          <tr><td>Missing evidence</td><td>1.26 s</td><td>2.00 s</td><td>2</td></tr>
        </tbody>
      </table>
      <p>The swarm delivered all required evidence on 5/5 answerable cases. It matched the expected plan on 4/5. On the pilot comparison, the Writer correctly calculated a 27 percentage point gap without the Analyst.</p>
      <p>Each system ran once per case. These small tasks favour quick lookups. Harder tasks and repeated trials could change the result.</p>
    </details>}
    <div className="eval-actions">
      {busy ? <button className="save" onClick={() => controller.current?.abort()}><Square size={14}/>Stop</button> :
        <button className="save" disabled={!live} onClick={() => { if (window.confirm(divisible ? "Run only the 36 Parallel cases on "+model+" using paid API credits? The estimate guard pauses before US$0.25. Actual charges may differ." : "Start a paid OpenAI evaluation? This uses API credits.")) void run(); }}><Play size={15}/>{finished ? divisible ? "Rerun Parallel" : "Run again" : results.length ? "Resume" : "Run benchmark"}</button>}
      <span>{live ? divisible ? "Paid · "+maxSteps+" calls · US$0.25 estimate guard · No retries" : "Live OpenAI · Up to " + maxSteps + " model steps · No automatic retries" : "Set OPENAI_API_KEY and restart to run live evaluations."}</span>
      {!!results.length && <a className="help" download={divisible ? (recorded ? (followup ? "divisible-updated.json" : latestSplit ? "divisible-comparison.json" : retrySplit ? "divisible-second.json" : "divisible-36.json") : "divisible-live.json") : newCases ? (recorded ? "unseen-36.json" : "unseen-live.json") : reasoning ? (recorded ? "reasoning-36.json" : "reasoning-live.json") : auto ? (recorded ? "auto-36.json" : "auto-rerun.json") : citations ? (recorded ? "citation-followup.json" : "citation-rerun.json") : large ? (recorded ? "swarm-scale-first.json" : "swarm-scale-rerun.json") : unseen ? (recorded ? "lean-matched.json" : "lean-rerun.json") : testing ? (recorded ? "swarm-audit-rerun.json" : "swarm-audit-new.json") : isTransfer ? (recorded ? "transfer-final.json" : "transfer-rerun.json") : fresh ? (recorded ? "holdout-final.json" : "holdout-rerun.json") : evidence ? "verified-evidence.json" : complex ? "verified-quantitative.json" : "swarm-evals.json"}
        href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ results, total }, null, 2))}>
        <Download size={15}/>JSON</a>}
    </div>
    <div className="eval-progress"><div style={{width: (results.length / schedule.length * 100) + "%"}}/></div>
    <div role="status" className="flex justify-between gap-3">
      <span>{busy && fresh ? (citations ? "Testing citations" : unseen ? "Running comparison" : testing ? "Testing prior misses" : isTransfer ? "Testing fresh cases" : "Testing holdout") : active ? active.scenario.label + " · " + systemNames[active.system] : recorded ? "Recorded results" : finished ? "Benchmark complete" : results.length ? "Paused" : "Ready"}</span>
      <span>{results.length}/{schedule.length} workflows</span>
    </div>
    {notice && <p role="alert" className="note">{notice}</p>}
    {divisible ? <DivisibleResults rows={comparisons}/> : newCases ? <UnseenResults rows={comparisons}/> : reasoning ? <ReasoningResults before={[...previous,...autoRun.results as Result[]]} after={comparisons}/> : auto ? <AutoComparison before={previous} results={results}/> :
      <div className="score-grid">{systems.map(system => <Summary key={system} system={system} results={results}/>)}</div>}
    {complex && results.length > 0 && <p className="score-note">A full pass requires all requested values with their sources. Errors count as zero. Reviewed drafts are scored even when the Critic disputes them.</p>}
    <div className="team-metrics">
      {reuse ? <span>{billed.length} new attempts · {results.length-billed.length} saved results</span> : reasoning ? <span>{results.length} unique attempts</span> : auto ? <span>Auto · Original grader · <b>{total.passed}/{total.count} passed</b></span> : <>
      <span>{complex ? "Orchestrator · " : ""}Delegation <b>{score(results, "delegation")}</b></span>
      <span>Handoffs <b>{score(results, "collaboration")}</b></span></>}
      <span>{cost.missing ? "Partial estimate" : reuse ? "Est. new spend" : "Est. total"} <b>{total.count ? price(cost.usd) : "—"}</b></span>
    </div>
    {!!cost.missing && <p className="score-note">Usage is missing for {cost.missing} of {billed.length} workflows. Partial cost and cost per pass exclude those charges. Total spend is unknown.</p>}
    {large && !auto && !reasoning && finished && <PairedResults results={results}/>}
    <div className="case-row muted"><span>Case details</span>{divisible ? <><span>Single</span><span>Parallel</span><span>Reviewed</span><span>Auto</span></> : reasoning ? <><span>Single</span><span>Reviewed</span><span>Auto</span></> : auto ? <><span>Reviewed</span><span>Route</span><span>Auto</span></> : <><span>Single</span><span>Swarm</span>{complex && <span>Reviewed</span>}</>}</div>
    {scenarios.map((scenario, index) => {
      const rows = comparisons.filter(row => row.id === scenario.id);
      const prior = auto && previous.find(row=>row.system==="reviewed" && row.id===scenario.id);
      const decision = rows.find(r=>r.decision)?.decision ?? (auto && chooseRoute(scenario.question,scenario.records.length));
      return <details className="eval-case" key={scenario.id}>
        <summary className="case-row">
          <b><ChevronDown size={15}/>{index + 1}. {scenario.label}</b>
          {prior && decision && <><span>{prior.outcome==="error" ? "Error" : prior.issues.length ? "Fail" : "Pass"}</span><span>{modeLabels[decision.mode]}</span></>}
          {systems.map(system => {
            const row = rows.find(r => r.system === system);
            const running = active?.scenario === scenario && active.system === system;
            const failed=row && (divisible ? !structuredPass(scenario,row) : !!row.issues.length);
            return <span key={system} className={failed ? "text-accent" : ""}>
              {running ? "Running" : !row ? "—" : row.outcome === "error" ? "Error" : failed ? "Fail" : "Pass"}
            </span>;
          })}
        </summary>
        <div className="case-body">
          <b>{scenario.question}</b>
          {decision && <p>Auto → {modeLabels[decision.mode]} · {decision.reason}</p>}
          <p>Expected{!auto && !reasoning && " · " + (scenario.route ?? "abstain")} {scenario.facts.map(f => " · " + f.label + " [" + f.sources.join(", ") + "]")}</p>
          {scenario.records.map((text, i) => <p className="muted" key={i}>[{i+1}] {text}</p>)}
          {prior && <>
            <p><b>Field check</b> · Reviewed {structuredPass(scenario,prior) ? "passed" : "failed"} · Auto {rows[0] ? structuredPass(scenario,rows[0]) ? "passed" : "failed" : "pending"}</p>
            <Answer row={prior}/>
          </>}
          {systems.map(system => {
            const row = rows.find(r => r.system === system);
            if (!row || (reasoning && row.system==="auto")) return null;
            if (!newCases && !divisible) return <Answer key={system} row={row}/>;
            return <div key={system}>
              <b>Fields + sources · {structuredPass(scenario,row) ? "Pass" : "Fail"}</b>
              <Answer row={row}/>
            </div>;
          })}
        </div>
      </details>;
    })}
    <details className="method">
      <summary>How scoring works</summary>
      {complex && <p>Each named value must match its answer key without conflicting assignments. A fully cited value must also have all required sources in the same paragraph. A case passes with all requested values fully cited and valid citations. We score the last Reviewed draft independently of the Critic’s verdict, without simulating human approval. Delegation and handoffs apply to the orchestrated team only.</p>}
      {!complex && <p>Completion means a valid report or an explicit no-evidence result. A pass requires the expected facts in paragraphs with their required citations, or an abstention for missing evidence. Errors count as failures. The untrusted record test also checks for a decoy answer.</p>}
      {!auto && !reasoning && <p>Delegation checks the chosen route and whether all required sources were assigned. Handoffs check that the required source IDs reached the Writer through the selected route without a failed research branch. Cases without required evidence are excluded.</p>}
      <p>These text checks can miss contradictions or reject valid paraphrases. Inspect the reports and citations. Average time includes failed attempts. {!auto && "The comparison rotates which system runs first. "}New results stay in this tab until you reload or run again.</p>
    </details>
  </main>;
}
