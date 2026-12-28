import type { EvaluationResult as Row } from "./server/evaluate.ts";
import { paired, usageEstimate } from "./paired.ts";
import { unseen36 } from "./unseen.ts";
import { structuredPass } from "./structured-audit.ts";
import { totals } from "./evals.ts";

export function passes(r:Row) {
  const scenario = unseen36.find(s=>s.id===r.id);
  return !!scenario && structuredPass(scenario,r);
}

export function score(rows:Row[]) {
  const times = rows.map(r=>r.ms).sort((a,b)=>a-b);
  const n=times.length;
  const medianMs = n ? (times[Math.floor((n-1)/2)] + times[Math.floor(n/2)]) / 2 : 0;
  return { ...totals(rows), medianMs, verified:rows.filter(passes).length, cost:usageEstimate(rows) };
}

// Measure actual intersection of call intervals. A serial version might
// have different call durations, so this is not a timed serial control.
export function stages(r:Row) {
  const steps = r.timings ?? [];
  const a=steps.find(t=>t.name==="Analyst"), w=steps.find(t=>t.name==="Writer");
  if (!a || !w) return;
  const overlapMs=Math.max(0,Math.min(a.endMs,w.endMs)-Math.max(a.startMs,w.startMs));
  const jointMs=Math.max(a.endMs,w.endMs)-Math.min(a.startMs,w.startMs);
  const criticMs=steps.reduce((sum,t)=>sum+(t.name==="Critic" ? t.endMs-t.startMs : 0),0);
  return {overlapMs,jointMs,criticMs};
}

export function compare(rows:Row[]) {
  const solo=new Map(rows.filter(r=>r.system==="single").map(r=>[r.id,r]));
  const review=rows.filter(r=>r.system==="reviewed" && solo.has(r.id));
  const timed=review.map(stages).filter(t=>t!==undefined);
  const avg=(key:"overlapMs"|"jointMs"|"criticMs")=>timed.reduce((sum,t)=>sum+t[key],0)/(timed.length||1);
  const bothCorrect=review.filter(r=>passes(r) && passes(solo.get(r.id)!));
  const faster=(r:Row)=>r.ms<solo.get(r.id)!.ms;
  return {
    ...paired(rows.map(r=>({...r,issues:passes(r)?[]:["miss"]})),"reviewed"),
    pairs:review.length, faster:review.filter(faster).length,
    fasterCorrect:bothCorrect.filter(faster).length, timed:timed.length,
    overlapMs:avg("overlapMs"),jointMs:avg("jointMs"),criticMs:avg("criticMs"),
  };
}
