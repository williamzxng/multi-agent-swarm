import {deepSplit} from "./deep-split.ts";
import type {EvaluationResult} from "./server/evaluate.ts";
import {structuredPass} from "./structured-audit.ts";

export const modes = ["single","parallel"] as const;
export type Mode = typeof modes[number];
export function matchPairs(rows: EvaluationResult[]) {
  return deepSplit.map(task=>{
    const find=(mode:Mode)=>{
      const attempts=rows.filter(r=>r.id===task.id && r.system===mode);
      if(attempts.length!==1) throw Error("Missing or repeated attempt for "+task.id);
      const row=attempts[0];
      return {row,pass:structuredPass(task,row)};
    };
    return {task,single:find("single"),parallel:find("parallel")};
  });
}
export type Pairs = ReturnType<typeof matchPairs>;

export function stats(pairs:Pairs,mode:Mode) {
  const runs=pairs.map(p=>p[mode]);
  const times=runs.map(r=>r.row.ms).sort((a,b)=>a-b);
  const count=runs.length;
  const middle=Math.floor(count/2);
  const cost=runs.every(r=>r.row.usd!==null)?runs.reduce((sum,r)=>sum+r.row.usd!,0):null;
  return {count,correct:runs.filter(r=>r.pass).length,cost,
    mean:count?times.reduce((sum,t)=>sum+t,0)/count:0,
    median:count?(times[middle]+times[count-1-middle])/2:0,
    errors:runs.filter(r=>r.row.outcome==="error").length,
    calls:runs.reduce((n,r)=>n+r.row.calls,0)};
}
