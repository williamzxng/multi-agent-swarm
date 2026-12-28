import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparisons, paths, summary } from "../lib/luna-results.ts";
import { lunaFinal } from "../lib/luna-final.ts";
import { gradeAnswer } from "../lib/evals.ts";
import type { EvaluationResult } from "../lib/server/evaluate.ts";

const receipt=JSON.parse(readFileSync("eval-results/luna-final.json","utf8"));
const before=JSON.parse(readFileSync("eval-results/luna-fresh.json","utf8"));
const rows:EvaluationResult[]=receipt.results;
const items=comparisons(rows,lunaFinal);

test("final holdout used unchanged scoring, one attempt per question and strategy, under ten cents",()=>{
  assert.deepEqual(receipt.settings,{...before.settings,budget:0.099});
  for(const file of ["lib/structured-audit.ts","lib/evals.ts","lib/cost.ts","lib/challenges.ts","lib/server/evaluate.ts"]){
    assert.equal(receipt.hashes[file],before.hashes[file],file);
  }
  assert.equal(items.length,36);
  assert.equal(rows.length,108);
  assert.equal(receipt.requests,180);
  assert.equal(rows.reduce((total,r)=>total+r.calls,0),receipt.requests);
  assert.ok(rows.every(r=>r.retries===0 && r.tokens && r.usd && r.usd>0 && !r.recoveries?.length));
  const cost=paths.reduce((total,path)=>total+summary(items,path).cost!,0);
  assert.ok(Math.abs(cost-receipt.spent)<1e-9 && cost<0.099);
});

test("final holdout preserved citations and balanced execution order, with real concurrent workers",()=>{
  for(const width of [2,3,4]){
    const orders=new Map<string,number>();
    for(const item of items.filter(i=>i.task.facts.length===width)){
      const order=rows.filter(r=>r.id===item.task.id).map(r=>r.groupStrategy??r.system).join(",");
      orders.set(order,(orders.get(order)??0)+1);
      for(const p of paths){
        const {row,pass}=item[p];
        assert.equal(row.model,"gpt-6-luna");
        assert.equal(row.calls,p==="concurrent-writers"?width:1);
        const spans=row.timings!;
        assert.equal(spans.length,row.calls);
        assert.ok(spans.every(s=>s.startMs>=0 && s.endMs<=row.ms));
        assert.ok(Math.max(...spans.map(t=>t.startMs))<Math.min(...spans.map(t=>t.endMs)));
        if(row.outcome==="report") assert.deepEqual(row.issues,gradeAnswer(item.task,row.report));
        else assert.equal(pass,false);
        for(const section of row.report?.sections??[]){
          const key=item.task.facts.find(f=>f.label.startsWith(section.heading+"="))!;
          assert.deepEqual(section.references,key.sources);
          if(pass) assert.ok(section.text.startsWith(key.label+". "));
        }
      }
    }
    assert.deepEqual([...orders.values()],[2,2,2,2,2,2]);
  }
});
