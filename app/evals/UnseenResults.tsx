import type { EvaluationResult as Row } from "../../lib/server/evaluate";
import { score, compare } from "../../lib/unseen-metrics";
import { systemNames } from "../../lib/evals";
import { families } from "../../lib/unseen";
import { seconds } from "../../lib/trace";

export default function UnseenResults({rows}:{rows:Row[]}) {
  const modes = ["single","auto","reviewed"] as const;
  const groups = Object.entries(families);
  const pair = compare(rows);
  return <section className="recorded" style={{overflowX:"auto"}}>
    <h2>First attempts</h2>
    <table style={{whiteSpace:"nowrap"}}><thead><tr>
      <th>Mode</th><th>Fields + sources</th><th>Text grader</th><th>Est. USD</th><th>Mean</th><th>Median</th>
    </tr></thead><tbody>{modes.map(mode=>{
      const s=score(rows.filter(r=>r.system===mode));
      return <tr key={mode}><th>{systemNames[mode]}</th>
        <td>{s.verified}/{s.count}</td><td>{s.passed}/{s.count}</td>
        <td>{s.cost.usd===null?"—":"$"+s.cost.usd.toFixed(4)+(s.cost.missing?"*":"")}</td>
        <td>{s.count?seconds(s.meanMs):"—"}</td><td>{s.count?seconds(s.medianMs):"—"}</td></tr>;
    })}</tbody></table>
    {pair.pairs>0 && <p>On {pair.pairs} paired questions the swarm alone passed {pair.wins}, Single alone passed {pair.losses} and both passed {pair.bothPass}. The swarm finished faster on {pair.faster}.</p>}
    {pair.timed>0 && <p>Mean parallel draft time {seconds(pair.jointMs)} with {seconds(pair.overlapMs)} of overlap. Critic calls averaged {seconds(pair.criticMs)} per team workflow.</p>}
    <table><thead><tr><th>Fields + sources</th>{modes.map(m=><th key={m}>{systemNames[m]}</th>)}</tr></thead>
      <tbody>{groups.map(([name,cases])=><tr key={name}>
        <th style={{textTransform:"capitalize"}}>{name}</th>{modes.map(m=>{
          const s=score(rows.filter(r=>r.system===m && cases.some(c=>c.id===r.id)));
          return <td key={m}>{s.verified}/{s.count}</td>;
        })}</tr>)}</tbody></table>
    <p>Case rows below use the original text grader. Expand a question to inspect the exact field check and model timings. An asterisk means usage is incomplete.</p>
  </section>;
}
