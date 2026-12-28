import { totals, systemNames } from "../../lib/evals";
import { usageEstimate } from "../../lib/paired";
import { structuredPass } from "../../lib/structured-audit";
import { scale } from "../../lib/scale";
import type { EvaluationResult as Row } from "../../lib/server/evaluate";

function scores(rows: Row[]) {
  const stats = totals(rows);
  const fields = rows.filter(r => structuredPass(scale.find(s=>s.id===r.id)!, r)).length;
  const cost = usageEstimate(rows);
  return [
    stats.passed + "/" + rows.length,
    fields + "/" + rows.length,
    cost.usd === null ? "—" : "$" + cost.usd.toFixed(4) + (cost.missing ? "*" : ""),
    (stats.meanMs/1000).toFixed(2) + " s",
  ];
}

export default function ReasoningResults({ before, after }: { before: Row[]; after: Row[] }) {
  return <div className="recorded" style={{overflowX:"auto"}}>
    <h2>Before → after</h2>
    <table style={{whiteSpace:"nowrap"}}>
      <thead><tr><th>Mode</th><th>Original grader</th><th>Fields + sources</th><th>Est. USD</th><th>Mean time</th></tr></thead>
      <tbody>{(["single","reviewed","auto"] as const).map(mode => {
        const rows = after.filter(r=>r.system===mode);
        const prior = before.filter(r=>r.system===mode && (!rows.length || rows.some(a=>a.id===r.id)));
        const now = rows.length ? scores(rows) : [];
        return <tr key={mode}><th>{systemNames[mode]}</th>
          {scores(prior).map((v,i)=><td key={i}>{v} → {now[i] ?? "—"}</td>)}</tr>;
      })}</tbody>
    </table>
    <p>* Partial estimate. One earlier Single and one earlier Reviewed workflow lacked usage. Mean time includes errors. Each Auto attempt also appears in its chosen route. Total spend below counts it once.</p>
  </div>;
}
