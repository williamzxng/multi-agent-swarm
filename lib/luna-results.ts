import { deepSplit } from "./deep-split.ts";
import type { EvaluationResult } from "./server/evaluate.ts";
import { structuredPass } from "./structured-audit.ts";

export const paths = ["single","concurrent-writers","shared-rule"] as const;
export type Path = typeof paths[number];
export const labels = { single:"Single", "concurrent-writers":"Parallel", "shared-rule":"Shared rule" };

// One baseline per question. Never count an unfinished group of three as a
// complete comparison or let a second attempt replace an earlier miss.
export function comparisons(rows:(EvaluationResult & {diagnostics?:string[]})[], suite=deepSplit) {
  return suite.flatMap(task=>{
    const find=(path:Path)=>{
      const attempts=rows.filter(r=>r.id===task.id && (r.groupStrategy ?? r.system)===path);
      if (attempts.length>1) throw Error("Duplicate attempt for "+task.id);
      const row=attempts[0];
      if (!row) return;
      const pass=structuredPass(task,row);
      // A secondary check for format-only misses. Keep the original strict
      // result and stored report intact. Only normalise the separator.
      const normal=structuredClone(row);
      for (const section of normal.report?.sections??[]) {
        section.text=section.text.replace(/^([\w-]+=(?:[A-Z]+|-?\d+(?:\.\d+)?))[;:]\s+/,"$1. ");
      }
      return {row,pass,separatorOnly:!pass && structuredPass(task,normal)};
    };
    const single=find("single"), parallel=find("concurrent-writers"), shared=find("shared-rule");
    if (!single || !parallel || !shared) return [];
    return [{task,single,"concurrent-writers":parallel,"shared-rule":shared}];
  });
}
export type Comparison = ReturnType<typeof comparisons>;

export function summary(items:Comparison, path:Path) {
  const runs=items.map(item=>item[path]);
  const sorted=runs.map(r=>r.row.ms).sort((a,b)=>a-b);
  const n=runs.length;
  const correct=runs.filter(r=>r.pass).length;
  const cost=runs.every(r=>r.row.usd!==null) ? runs.reduce((a,r)=>a+r.row.usd!,0) : null;
  return {
    n, correct, cost,
    completed:runs.filter(r=>r.row.outcome==="report").length,
    separators:runs.filter(r=>r.separatorOnly).length,
    valueMisses:runs.filter(r=>r.row.outcome==="report" && !r.pass && !!r.row.fields?.missed.length).length,
    citationMisses:runs.filter(r=>r.row.outcome==="report" && !r.pass && !r.row.fields?.missed.length && !!r.row.fields?.uncited.length).length,
    perCorrect: cost!==null && correct ? cost/correct : null,
    errors:runs.filter(r=>r.row.outcome==="error").length,
    mean:n?sorted.reduce((a,b)=>a+b,0)/n:0,
    median:n?(sorted[Math.floor(n/2)]+sorted[Math.floor((n-1)/2)])/2:0,
    p95:n?sorted[Math.ceil(n*0.95)-1]:0,
    calls:runs.reduce((n,r)=>n+r.row.calls,0),
  };
}
