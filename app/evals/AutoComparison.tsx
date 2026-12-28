import { matchedSpend } from "../../lib/auto-comparison";
import { totals, type Result } from "../../lib/evals";
import { scale } from "../../lib/scale";
import { usageEstimate } from "../../lib/paired";
import { structuredPass } from "../../lib/structured-audit";
import { seconds } from "../../lib/trace";

function describe(rows: Result[]) {
  const stats = totals(rows);
  const cost = usageEstimate(rows);
  const checked = rows.filter(r=>structuredPass(scale.find(s=>s.id===r.id)!,r)).length;
  return [
    stats.count ? stats.passed + "/" + stats.count : "—",
    stats.count ? checked + "/" + stats.count : "—",
    stats.count ? seconds(stats.meanMs) : "—",
    cost.usd === null ? "—" : "$" + cost.usd.toFixed(5) + (cost.missing ? "*" : ""),
    stats.calls, stats.count - stats.completed,
  ];
}

export default function AutoComparison({ before, results }: {before:Result[]; results:Result[]}) {
  // While running, compare only the same questions on both sides.
  const ids = new Set(results.map(r=>r.id));
  const prior = before.filter(r=>ids.has(r.id));
  const alwaysReviewed = prior.filter(r=>r.system==="reviewed");
  const spend = matchedSpend(alwaysReviewed,results);
  const columns = [describe(prior.filter(r=>r.system==="single")),
    describe(alwaysReviewed), describe(results)];
  const single = results.filter(r=>r.decision?.mode==="single").length;
  const reviewed = results.filter(r=>r.decision?.mode==="reviewed").length;
  return <section className="recorded auto-results">
    <h2>Same questions, different routes</h2>
    <p>Auto used one Writer for <b>{single}</b> questions and the reviewed team for <b>{reviewed}</b>. The router made zero model calls.</p>
    <table>
      <thead><tr><th>Metric</th><th>Prior single</th><th>Prior reviewed</th><th>Auto</th></tr></thead>
      <tbody>{["Original grader","Field check","Mean time","Est. USD","Model steps","Errors"].map((label,i)=>
        <tr key={label}><td>{label}</td>{columns.map((values,j)=><td key={j}>{values[i]}</td>)}</tr>)}</tbody>
    </table>
    {spend.saved !== null && <p><b>{Math.abs(100 * spend.saved).toFixed(1)}% {spend.saved >= 0 ? "lower" : "higher"} cost vs Reviewed</b> on the {spend.count} questions with usage on both sides
      {". "}${spend.before.toFixed(5)} before and ${spend.after.toFixed(5)} with Auto.</p>}
    <p>* Partial cost excludes workflows with missing usage. The field check reads exact named answers and required citations. The original grader also scans prose, which can misidentify conflicts.</p>
  </section>;
}
