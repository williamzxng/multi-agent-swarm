import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { divisible36 } from "../lib/divisible.ts";
import { compareSpeed, measure, verified } from "../lib/divisible-metrics.ts";
import { asRoutes } from "../lib/reasoning-comparison.ts";
import { partitions } from "../lib/partitions.ts";
import type { EvaluationResult } from "../lib/server/evaluate.ts";
import { checkGroup } from "../lib/server/tools/group-checks.ts";
import { mergeAnswers } from "../lib/server/parallel-answers.ts";
import { gradeAnswer } from "../lib/evals.ts";

const read=(file:string):EvaluationResult[]=>JSON.parse(readFileSync("eval-results/"+file+".json","utf8")).results;
const live=read("divisible-live-fix");
const before=asRoutes(read("divisible-36"));
const single=before.filter(r=>r.system==="single");
const after=asRoutes(live).filter(r=>r.system==="parallel");

test("36 unique paid workflows, 108 concurrent calls, no retries and unchanged scoring",()=>{
  assert.deepEqual(live.map(r=>r.id),divisible36.map(s=>s.id));
  assert.equal(after.length,36);
  for(const [i,r] of after.entries()){
    assert.equal(r.model,"gpt-5.4-mini");
    assert.equal(r.calls,divisible36[i].facts.length);
    assert.equal(r.timings!.length,r.calls);
    assert.ok(Math.max(...r.timings!.map(t=>t.startMs))<Math.min(...r.timings!.map(t=>t.endMs)));
    assert.equal(r.retries,0);
    if(r.outcome==="report") assert.deepEqual(r.issues,gradeAnswer(divisible36[i],r.report));
  }
  const stats=measure(after);
  assert.equal(stats.correct,34);
  assert.equal(stats.calls,108);
  assert.equal(stats.cost.missing,0);
  assert.equal(stats.cost.usd!.toFixed(6),"0.142352");
  assert.equal(measure(single).correct,35);
  assert.deepEqual(compareSpeed([...after,...single]),{pairs:36,wins:27,both:33,correctWins:24});
});

const lines=(...quotes:string[])=>quotes.map((quote,i)=>({id:2+i*3,quote:"[Store] "+quote}));
test("whole lots and fixed vs metered cost checks work with new units, prices and ordering",()=>{
  const stock=lines("8 screws per kit.","7 crates.","2 screws broken.","10 screws per crate.");
  const q="For each warehouse find the remaining screws after packing full kits.";
  assert.equal(checkGroup(q,stock)?.value,"4");
  assert.equal(checkGroup(q,[...stock.slice(0,3),{id:11,quote:"10 screws per truck."}]),undefined);
  assert.equal(checkGroup(q,[...stock,{id:14,quote:"4 screws were reserved."}]),undefined);
  const plan="Choose the lower cost for each customer including the plan setup fee. Return PLAN or METER.";
  const prices=(n:number)=>lines("Setup fee of 5.","Monthly plan costs 30.",n+" sessions planned.","Meter rate is 5 per session.");
  assert.equal(checkGroup(plan,prices(9))?.value,"PLAN");
  assert.equal(checkGroup(plan,prices(5))?.value,"METER");
  assert.equal(checkGroup(plan,prices(7)),undefined);
  assert.equal(checkGroup(plan+" Setup fee waived.",prices(9)),undefined);
  assert.equal(checkGroup(plan,prices(9).slice(1)),undefined);
});

// This is a regression test, never a new model trial. Keep the original live
// results intact. The model never receives the fixtures' facts or answer key.
test("offline recheck of all frozen results only changes the two failed cases",()=>{
  const changed:string[]=[];
  const rechecked=after.map((row,i)=>{
    const {question,records}=divisible36[i];
    const groups=partitions(question,records)!;
    const answers=groups.map(({field,ids},index)=>{
      const old=row.report?.sections.find(s=>s.heading===field);
      if (!old && !row.branchErrors?.some(e=>e.startsWith("Writer "+(index+1)+" · The formula"))) return null;
      const check=checkGroup(question,ids.map(id=>({id,quote:records[id-1]})));
      const section=check && !old?.text.startsWith(field+"="+check.value+". ")
        ? {heading:field,text:field+"="+check.value+". "+check.method,references:check.references} : old;
      if (!section) return null;
      if (section!==old) changed.push(row.id);
      return {title:field,summary:{text:field,references:section.references},sections:[section]};
    });
    const report=mergeAnswers(answers);
    return !!report && verified({...row,outcome:"report",report});
  });
  assert.deepEqual([...new Set(changed)],after.filter(r=>!verified(r)).map(r=>r.id));
  assert.equal(rechecked.filter(Boolean).length,36);
});
