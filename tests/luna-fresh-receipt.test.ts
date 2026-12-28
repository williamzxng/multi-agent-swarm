import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {comparisons, paths, summary} from "../lib/luna-results.ts";
import {lunaFresh} from "../lib/luna-fresh.ts";
import {gradeAnswer} from "../lib/evals.ts";
import type {EvaluationResult} from "../lib/server/evaluate.ts";
const prior = JSON.parse(readFileSync("eval-results/luna-comparison.json","utf8"));
const saved = JSON.parse(readFileSync("eval-results/luna-fresh.json","utf8"));
const rows:EvaluationResult[] = saved.results;
const items=comparisons(rows,lunaFresh);

test("the fresh live comparison used exactly the previous agent and grader versions",()=>{
  assert.deepEqual(saved.settings,prior.settings);
  for (const file of Object.keys(prior.hashes)) {
    if(file==="app/api/evals/route.ts"||file==="scripts/compare-luna.ts") continue;
    assert.equal(saved.hashes[file],prior.hashes[file],file);
  }
  assert.equal(rows.length,108);
  assert.equal(items.length,36);
  assert.equal(saved.requests,180);
  assert.equal(rows.reduce((n,r)=>n+r.calls,0),180);
  assert.equal(saved.settings.retries,0);
  const spend=paths.reduce((n,p)=>n+summary(items,p).cost!,0);
  assert.ok(spend>0 && spend<0.30 && Math.abs(spend-saved.spent)<1e-9);
});

test("all three strategies were timed, scored once and balanced for order within group sizes",()=>{
  for (const width of [2,3,4]) {
    const order=new Map<string,number>();
    for(const item of items.filter(i=>i.task.facts.length===width)){
      const seq=rows.filter(r=>r.id===item.task.id).map(r=>r.groupStrategy??r.system).join(",");
      order.set(seq,(order.get(seq)??0)+1);
      for(const path of paths){
        const {row,pass}=item[path];
        assert.ok(row.model==="gpt-6-luna" && row.usd && row.tokens && row.retries===0);
        assert.equal(row.system,path==="single"?"single":"parallel");
        assert.equal(row.calls,path==="concurrent-writers"?width:1);
        const timings=row.timings!;
        assert.equal(timings.length,row.calls);
        assert.ok(timings.every(t=>t.startMs>=0&&t.endMs<=row.ms));
        assert.ok(Math.max(...timings.map(t=>t.startMs))<Math.min(...timings.map(t=>t.endMs)));
        if(row.outcome==="report") assert.deepEqual(row.issues,gradeAnswer(item.task,row.report));
        else assert.equal(pass,false);
        if (pass) for(const fact of item.task.facts){
          const section=row.report!.sections.find(s=>s.heading===fact.label.split("=")[0])!;
          assert.ok(section.text.startsWith(fact.label+". "));
          assert.deepEqual([...section.references].sort((a,b)=>a-b),fact.sources);
        }
      }
    }
    assert.deepEqual([...order.values()],[2,2,2,2,2,2]);
  }
});
