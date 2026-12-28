import { challengeSystems, totals, type Result } from "../../lib/evals";
import { paired } from "../../lib/paired";
import { quantities, decisions, reconciliation, scale } from "../../lib/scale";
import { structuredPass } from "../../lib/structured-audit";

export default function PairedResults({results}:{results: Result[]}) {
  const groups = { Calculations:quantities, Decisions:decisions, Reconciliation:reconciliation };
  return <details className="recorded breakdown" open>
    <summary>How often did the swarm win?</summary>
    <table>
      <thead><tr><th>Full passes</th><th>Single</th><th>Orchestrated</th><th>Reviewed</th></tr></thead>
      <tbody>
        {Object.entries(groups).map(([name,group])=><tr key={name}><td>{name}</td>
          {challengeSystems.map(system=>{
            const rows=results.filter(r=>r.system===system && group.some(s=>s.id===r.id));
            return <td key={system}>{totals(rows).passed}/{group.length}</td>;
          })}
        </tr>)}
      </tbody>
    </table>
    <p>Each win means the team passed a question the single agent missed. Both successes and shared failures count as ties.</p>
    <table>
      <thead><tr><th>vs single</th><th>Wins</th><th>Ties</th><th>Losses</th><th>Exact p</th></tr></thead>
      <tbody>{(["swarm","reviewed"] as const).map(team=>{
        const {wins,losses,bothPass,bothMiss,p}=paired(results,team);
        return <tr key={team}><td>{team==="swarm"?"Orchestrated":"Reviewed"}</td>
          <td>{wins}</td><td>{bothPass+bothMiss}</td><td>{losses}</td><td>{p.toFixed(3)}</td></tr>;
      })}</tbody>
    </table>
    <p>The two-sided paired test uses only wins and losses. A few differences give little evidence of a repeatable advantage.</p>
    <h3>Separate check of the answer fields</h3>
    <p>The original grader can mistake a quantity in the summary for a second answer. This check reads exact assignments and their required sources in the named sections. It also rejects conflicting equals signs. The original scores above stay unchanged.</p>
    <table>
      <thead><tr><th>Passes</th><th>Single</th><th>Orchestrated</th><th>Reviewed</th></tr></thead>
      <tbody><tr><td>Field check</td>{challengeSystems.map(system=>
        <td key={system}>{results.filter(r=>r.system===system && structuredPass(scale.find(s=>s.id===r.id)!,r)).length}/{scale.length}</td>)}</tr></tbody>
    </table>
  </details>;
}
