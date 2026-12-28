import { ArrowLeft, ChevronDown } from "lucide-react";
import previous from "../../eval-results/luna-comparison.json";
import finalRun from "../../eval-results/luna-final.json";
import { lunaFinal } from "../../lib/luna-final";
import holdout from "../../eval-results/luna-fresh.json";
import { lunaFresh } from "../../lib/luna-fresh";
import { comparisons, labels, paths, summary } from "../../lib/luna-results";
import type { EvaluationResult } from "../../lib/server/evaluate";
import { seconds } from "../../lib/trace";
import "./evals.css";

const usd = (amount:number|null)=>amount===null ? "Unavailable" : "$"+amount.toFixed(5);

// Read only. Viewing a question never schedules a new evaluation.
export default function LunaResults({suite}:{suite:"luna"|"luna-fresh"|"luna-final"}) {
  const final=suite==="luna-final";
  const fresh=suite==="luna-fresh";
  const data=final ? finalRun : fresh ? holdout : previous;
  const items=comparisons(data.results as EvaluationResult[],final ? lunaFinal : fresh ? lunaFresh : undefined);
  const causes=new Map<string,number>();
  for (const {single} of items) for (const cause of single.row.diagnostics??[]) {
    causes.set(cause,(causes.get(cause)??0)+1);
  }
  const correct=items.filter(item=>paths.every(path=>item[path].pass));
  const decisions=items.filter(i=>/=(YES|NO)$/.test(i.task.facts[0].label));
  const calculations=items.filter(i=>!decisions.includes(i));
  const formatMisses=paths.flatMap(path=>items.filter(i=>i[path].separatorOnly)
    .map(i=>labels[path]+" · "+i.task.label));
  return <main className="evaluations complex">
    <div className="flex justify-between items-center">
      <a href="/evals" className="inline-flex gap-2 items-center help"><ArrowLeft size={16}/>Evaluations</a>
      <span className="muted">29 Dec 2026 · {final?"Final comparison":fresh?"First holdout":"Repeat questions"}</span>
    </div>
    <h1>Does splitting work <em>pay off?</em></h1>
    <div className="suite-links">
      <a aria-current={suite==="luna"?"page":undefined} href="/evals?suite=luna">Original 36</a>
      <a aria-current={fresh?"page":undefined} href="/evals?suite=luna-fresh">First holdout</a>
      <a aria-current={final?"page":undefined} href="/evals?suite=luna-final">Final 36</a>
    </div>
    <p>{items.length} multi-step questions, each with two to four independent groups. All three approaches used the same questions, source records and model.</p>
    {final && <p className="score-note mt-3">These are new questions. The server now uses the same calculator and citation checks in all three workflows. Each workflow got one attempt.</p>}
    <div className="score-grid">
      {paths.map(path=>{
        const s=summary(items,path);
        return <section key={path} className="scorecard">
          <h2>{labels[path]}</h2>
          <div className="tally">{s.correct}/{s.n} <span>{(100*s.correct/s.n).toFixed(1)}%</span></div>
          <dl>{Object.entries({
            "Mean time":seconds(s.mean),"Median":seconds(s.median),"95th percentile":seconds(s.p95),
            "Est. USD":usd(s.cost),"Per pass":usd(s.perCorrect),"Model calls":s.calls,"Workflow errors":s.errors,
          }).map(([key,val])=><div key={key}><dt>{key}</dt><dd>{val}</dd></div>)}</dl>
        </section>;
      })}
    </div>
    <div className="team-metrics">
      <span>{data.settings.model} · {data.requests} calls · {data.settings.retries} retries</span>
      <strong>{usd(data.spent)} estimated total</strong>
    </div>
    <p className="score-note">An answer passes when every group has the exact answer and all required citations. Errors count as misses. Cost per pass includes money spent on failed attempts.</p>
    {!!formatMisses.length && <p className="note">The strict grader requires a period after each value. {formatMisses.join(", ")} failed this check.</p>}
    <section className="recorded breakdown">
      <h2 className="font-semibold">Accuracy by workflow</h2>
      <table><thead><tr><th>Outcome</th>{paths.map(path=><th key={path}>{labels[path]}</th>)}</tr></thead>
        <tbody>{(["correct","errors","valueMisses","citationMisses","separators"] as const).map(metric=>
          <tr key={metric}><th>{{correct:"Passed",errors:"Workflow failed",valueMisses:"Missing or wrong value",
            citationMisses:"Missing evidence",separators:"Punctuation only"}[metric]}</th>
            {paths.map(path=><td key={path}>{summary(items,path)[metric]}</td>)}</tr>
        )}</tbody>
      </table>
      {!!causes.size && <details className="method">
        <summary>Why Single failed to calculate some answers</summary>
        {[...causes].map(([cause,count])=><p key={cause}>{cause} · {count} {count===1?"workflow":"workflows"}</p>)}
        <p>A rejected response can contain more than one problem. For example, a calculator expecting 14*9 rejects West=14*9. Parallel can remove a matching field name before calculating. This comparison measures the full workflows, including these formatting differences.</p>
      </details>}
      <p>A single error in a required group fails the question. Workflow failures count even when a partial answer survives.{!!formatMisses.length && " Punctuation misses passed after changing only the separator."}</p>
    </section>
    <section className="recorded breakdown">
      <h2 className="font-semibold">Results by question type</h2>
      <p>Each cell shows questions passed out of all attempts. Errors are included in the attempt count.</p>
      <table><thead><tr><th>Question type</th>{paths.map(path=><th key={path}>{labels[path]}</th>)}</tr></thead>
        <tbody>{[calculations, decisions].map((group,index)=>
          <tr key={index}><th>{index ? "Yes or no" : "Numeric"}</th>
            {paths.map(path=>{
              const s=summary(group,path);
              return <td key={path}>{s.correct}/{s.n} · {s.errors} {s.errors===1?"error":"errors"}</td>;
            })}
          </tr>
        )}</tbody>
      </table>
    </section>
    <section className="recorded breakdown">
      <h2 className="font-semibold">Speed on correct answers</h2>
      <p>These averages cover only the {correct.length} questions all three answered correctly. The figures above include every attempt.</p>
      <table><thead><tr><th>Groups</th><th>Cases</th>{paths.map(path=><th key={path}>{labels[path]}</th>)}</tr></thead>
        <tbody>{[2,3,4,0].map(width=>{
          const subset=correct.filter(i=>!width || i.task.facts.length===width);
          return <tr key={width}><th>{width||"All"}</th><td>{subset.length}</td>
            {paths.map(path=><td key={path}>{subset.length?seconds(summary(subset,path).mean):"—"}</td>)}</tr>;
        })}</tbody>
      </table>
      {(["concurrent-writers","shared-rule"] as const).map(path=>{
        const both=items.filter(i=>i.single.pass&&i[path].pass);
        const wins=both.filter(i=>i[path].row.ms<i.single.row.ms).length;
        return <p key={path}><b>{labels[path]}</b> finished sooner than Single on {wins} of {both.length} questions where both passed.</p>;
      })}
    </section>
    <details className="recorded">
      <summary>How the comparison works</summary>
      <p><b>Single</b> gives one Writer all groups. <b>Parallel</b> sends one request per group concurrently. <b>Shared rule</b> asks one Analyst for a formula and applies it to each group locally.</p>
      {final && <p>Single receives all the row values at once and proposes a formula for each row. Parallel workers each see one row. Shared rule sees the column descriptions and proposes a single formula for the whole table. All three use the same arithmetic operators, comparison checks, and source mapping. The server adds the citations locally. No worker can borrow a result from another worker.</p>}
      <p>{(fresh || final) ? "These 36 questions use new scenarios and source data. The test keeps the previous mix of 24 calculations and 12 decisions. All questions use labelled numeric records." :
        <>These are the same questions as the <a className="underline" href="/evals?suite=deep-split">previous benchmark</a>.</>} Each method ran once per question. All six orderings were balanced within each group size. Test questions ran one at a time with medium reasoning and a 4,000-token output limit per call. Timings cover the server workflow through validation and merging.</p>
    </details>
    <div className="case-row muted mt-4"><span>Question</span><span>Single</span><span>Parallel</span><span>Shared</span></div>
    {items.map((item,i)=><details className="eval-case" key={item.task.id}>
      <summary className="case-row">
        <b><ChevronDown size={15}/>{i+1}. {item.task.label}</b>
        {paths.map(path=><span className={item[path].pass?"":"text-accent"} key={path}>
          {item[path].pass?"Pass":item[path].row.outcome==="error"?"Error":"Miss"}
        </span>)}
      </summary>
      <div className="case-body">
        <p>{item.task.question}</p>
        <b>Expected · {item.task.facts.map(f=>f.label+" ["+f.sources.join(", ")+"]").join(" · ")}</b>
        {paths.map(path=>{
          const {row,pass}=item[path];
          return <section className="eval-answer" key={path}>
            <h3>{labels[path]} · {seconds(row.ms)} · {usd(row.usd)} · {row.calls} {row.calls===1?"call":"calls"}</h3>
            {row.report?.sections.map(s=><p key={s.heading}>{s.text} <b>[{s.references.join(", ")}]</b></p>)}
            {!!row.calculations?.length && <details className="method">
              <summary>Calculator log</summary>
              {row.calculations.map(({formula,result},index)=>
                <p key={index}><code>{formula} = {result}</code></p>)}
            </details>}
            {row.recoveries?.map((note,j)=><p key={j}>{note}</p>)}
            {row.diagnostics?.map(note=><p key={note}>Calculator check · {note}</p>)}
            {item[path].separatorOnly && <p>Correct values and citations. The separator failed the exact format check.</p>}
            {!pass && [...row.issues,...(row.branchErrors??[])].map((issue,j)=><p className="text-accent" key={j}>{issue}</p>)}
          </section>;
        })}
        <details className="method"><summary>Source records</summary>
          {item.task.records.map((s,j)=><p key={j}>[{j+1}] {s}</p>)}
        </details>
      </div>
    </details>)}
  </main>;
}
