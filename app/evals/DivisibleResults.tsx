import { divisible36, strategies } from "../../lib/divisible";
import { compareSpeed, measure, verified } from "../../lib/divisible-metrics";
import { systemNames, type Result } from "../../lib/evals";
import { seconds } from "../../lib/trace";

export default function DivisibleResults({rows}:{rows:Result[]}) {
  const speed=compareSpeed(rows);
  const correct=rows.filter(verified);
  const matched=correct.filter(r=>(r.system==="single" || r.system==="parallel") &&
    correct.some(peer=>peer.id===r.id && peer.system===(r.system==="single" ? "parallel" : "single")));
  const pairedMean=(mode:"single"|"parallel")=>seconds(measure(matched.filter(r=>r.system===mode)).meanMs);
  return <section className="recorded" style={{overflowX:"auto"}}>
    <h2>End-to-end results</h2>
    <table style={{whiteSpace:"nowrap"}}>
      <thead><tr><th>Mode</th><th>Fields + sources</th><th>Mean</th><th>Median</th><th>Est. USD</th><th>Calls</th></tr></thead>
      <tbody>{[...strategies,"auto" as const].map(mode=>{
        const s=measure(rows.filter(r=>r.system===mode));
        return <tr key={mode}><th>{systemNames[mode]}</th><td>{s.correct}/{s.count}</td>
          <td>{s.count?seconds(s.meanMs):"—"}</td><td>{s.count?seconds(s.medianMs):"—"}</td>
          <td>{s.cost.usd===null?"—":"$"+s.cost.usd.toFixed(4)+(s.cost.missing?"*":"")}</td><td>{s.calls}</td></tr>;
      })}</tbody>
    </table>
    {speed.both>0 && <p><strong>When both were correct</strong> · Parallel was faster on {speed.correctWins}/{speed.both} matched cases.
      {" "}Mean time was {pairedMean("parallel")} for Parallel and {pairedMean("single")} for Single.</p>}
    {speed.pairs>0 && <p>Including failures, Parallel finished sooner on {speed.wins}/{speed.pairs}. Fast errors can lower the averages in these tables.</p>}
    <table><thead><tr><th>Groups</th><th>Single</th><th>Parallel</th><th>Parallel faster</th></tr></thead>
      <tbody>{[2,3,4].map(n=>{
        const subset=rows.filter(r=>divisible36.some(s=>s.id===r.id && s.facts.length===n));
        const speed=compareSpeed(subset);
        return <tr key={n}><th>{n} groups</th>{(["single","parallel"] as const).map(m=>{
          const s=measure(subset.filter(r=>r.system===m));
          return <td key={m}>{s.count?seconds(s.meanMs):"—"}</td>;
        })}<td>{speed.wins}/{speed.pairs}</td></tr>;
      })}</tbody>
    </table>
    <p>Auto chose {strategies.map(m=>systemNames[m]+" "+rows.filter(r=>r.system==="auto" && r.decision?.mode===m).length).join(" · ")}. Each Auto run counts once in the total cost. An asterisk means usage is incomplete.</p>
  </section>;
}
