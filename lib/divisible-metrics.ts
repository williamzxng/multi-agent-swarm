import { divisible36 } from "./divisible.ts";
import { totals, type Result } from "./evals.ts";
import { usageEstimate } from "./paired.ts";
import { structuredPass } from "./structured-audit.ts";

export function verified(row:Result) {
  const task=divisible36.find(s=>s.id===row.id);
  return !!task && structuredPass(task,row);
}

export function measure(rows:Result[]) {
  const times=rows.map(r=>r.ms).sort((a,b)=>a-b);
  const middle=Math.floor(times.length/2);
  const medianMs=times.length%2 ? times[middle] : times.length ? (times[middle]+times[middle-1])/2 : 0;
  return {...totals(rows),medianMs,correct:rows.filter(verified).length,cost:usageEstimate(rows)};
}

export function compareSpeed(rows:Result[]) {
  const single=new Map(rows.filter(r=>r.system==="single").map(r=>[r.id,r]));
  const paired=rows.filter(r=>r.system==="parallel" && single.has(r.id));
  const faster=(r:Result)=>r.ms<single.get(r.id)!.ms;
  const both=paired.filter(r=>verified(r) && verified(single.get(r.id)!));
  return {pairs:paired.length,wins:paired.filter(faster).length,both:both.length,correctWins:both.filter(faster).length};
}
