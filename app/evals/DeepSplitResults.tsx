import { ArrowLeft, ChevronDown } from "lucide-react";
import receipt from "../../eval-results/deep-split.json";
import { matchPairs, modes, stats } from "../../lib/deep-split-results";
import type { EvaluationResult } from "../../lib/server/evaluate";
import { seconds } from "../../lib/trace";
import "./evals.css";

const prices = (amount:number|null)=>amount===null?"Unknown":"$"+amount.toFixed(5);
const label = {single:"Single",parallel:"Parallel"};

// A read-only receipt. There is deliberately no action to submit a live run.
export default function DeepSplitResults() {
  const pairs=matchPairs(receipt.results as EvaluationResult[]);
  const both=pairs.filter(p=>p.single.pass && p.parallel.pass);
  const faster=pairs.filter(p=>p.parallel.row.ms<p.single.row.ms);
  const bothFaster=both.filter(p=>p.parallel.row.ms<p.single.row.ms);
  return <main className="evaluations">
    <div className="flex justify-between items-center">
      <a href="/evals" className="inline-flex gap-2 items-center help"><ArrowLeft size={16}/>Evaluations</a>
      <span className="muted">29 Dec 2026 · Saved results</span>
    </div>
    <h1>Single or <em>Parallel?</em></h1>
    <p>36 new multi-step questions. Each group has eight input quantities. Single sees every group together. Parallel sends each one to a separate Writer.</p>
    <div className="score-grid">{modes.map(mode=>{
      const s=stats(pairs,mode);
      return <section key={mode} className="scorecard">
        <h2>{label[mode]}</h2>
        <div className="tally">{s.correct}/{s.count} <span>{(100*s.correct/s.count).toFixed(1)}% correct</span></div>
        <dl>{Object.entries({"Mean time":seconds(s.mean),"Median time":seconds(s.median),
          "Est. USD":prices(s.cost),"Model calls":s.calls,"Workflow errors":s.errors}).map(([key,value])=>
            <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      </section>;
    })}</div>
    <div className="team-metrics"><span>{receipt.settings.model} · {receipt.requests} calls · 0 retries</span>
      <strong>{prices(receipt.spent)} estimated total</strong></div>
    <p className="score-note">Each question requires all exact answers and all required sources. Errors count as misses and their times are included. Both modes used reasoning effort “none” and {receipt.settings.perGroup} output tokens per group.</p>
    <section className="recorded">
      <b>Parallel finished sooner on {faster.length} of {pairs.length} questions.</b>
      {both.length>0 && <p>On the {both.length} both got right, Parallel was faster on {bothFaster.length}. Mean times were {seconds(stats(both,"single").mean)} for Single and {seconds(stats(both,"parallel").mean)} for Parallel.</p>}
      <table><thead><tr><th>Groups</th><th>Single correct</th><th>Parallel correct</th><th>Single mean</th><th>Parallel mean</th></tr></thead>
      <tbody>{[2,3,4].map(n=>{
        const group=pairs.filter(p=>p.task.facts.length===n);
        return <tr key={n}><th>{n}</th>{modes.map(m=><td key={m}>{stats(group,m).correct}/{group.length}</td>)}
          {modes.map(m=><td key={m}>{seconds(stats(group,m).mean)}</td>)}</tr>;
      })}</tbody></table>
    </section>
    <div className="case-row muted"><span>Inspect a question</span><span>Single</span><span>Parallel</span></div>
    {pairs.map((pair,i)=><details key={pair.task.id} className="eval-case">
      <summary className="case-row"><b><ChevronDown size={15}/>{i+1}. {pair.task.label}</b>
        {modes.map(m=><span key={m} className={pair[m].pass?"":"text-accent"}>{pair[m].pass?"Pass":pair[m].row.outcome==="error"?"Error":"Miss"}</span>)}
      </summary>
      <div className="case-body">
        <b>{pair.task.question}</b>
        <p>Expected · {pair.task.facts.map(f=>f.label+" ["+f.sources.join(", ")+"]").join(" · ")}</p>
        {pair.task.records.map((s,k)=><p className="muted" key={k}>[{k+1}] {s}</p>)}
        {modes.map(m=>{
          const {row,pass}=pair[m];
          return <section className="eval-answer" key={m}>
            <h3>{label[m]} · {seconds(row.ms)} · {prices(row.usd)}</h3>
            {row.report?.sections.map(s=><p key={s.heading}>{s.text} <b>[{s.references.join(", ")}]</b></p>)}
            {row.recoveries?.map((s,k)=><p key={k}>{s}</p>)}
            {!pass && [...row.issues,...(row.branchErrors??[])].map((s,k)=><p key={k} className="text-accent">{s}</p>)}
          </section>;
        })}
      </div>
    </details>)}
  </main>;
}
