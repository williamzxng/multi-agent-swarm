import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparisons, paths, summary } from "../lib/luna-results.ts";
import type { EvaluationResult } from "../lib/server/evaluate.ts";
import { gradeAnswer } from "../lib/evals.ts";

const receipt=JSON.parse(readFileSync("eval-results/luna-comparison.json","utf8"));
const rows:EvaluationResult[]=receipt.results;
const items=comparisons(rows);

test("every question has exactly one measured attempt for each strategy and a single counted baseline",()=>{
  assert.equal(items.length,36);
  assert.equal(rows.length,108);
  assert.equal(receipt.requests,180);
  assert.equal(rows.reduce((n,r)=>n+r.calls,0),180);
  assert.equal(receipt.settings.retries,0);
  assert.ok(rows.every(r=>r.retries===0 && r.model==="gpt-6-luna" && r.usd!==null && r.usd>0 && r.tokens));
  const spend=paths.reduce((n,path)=>n+summary(items,path).cost!,0);
  assert.ok(spend>0 && spend<0.30);
  assert.ok(Math.abs(receipt.spent-spend)<1e-9);
  assert.throws(()=>comparisons([...rows,rows[0]]),/Duplicate/);
  assert.equal(comparisons(rows.slice(1)).length,35);
});

test("all six orders were used twice at each group size and parallel request intervals actually overlap",()=>{
  for(const width of [2,3,4]) {
    const permutations=new Map<string,number>();
    for(const item of items.filter(i=>i.task.facts.length===width)) {
      const order=rows.filter(r=>r.id===item.task.id).map(r=>r.groupStrategy??r.system).join(",");
      permutations.set(order,(permutations.get(order)??0)+1);
      for(const path of paths) {
        const {row,pass}=item[path];
        assert.equal(row.system,path==="single"?"single":"parallel");
        assert.equal(row.calls,path==="concurrent-writers"?width:1);
        const timing=row.timings!;
        assert.equal(timing.length,row.calls);
        assert.ok(timing.every(t=>t.startMs>=0 && t.endMs<=row.ms));
        assert.ok(Math.max(...timing.map(t=>t.startMs))<Math.min(...timing.map(t=>t.endMs)));
        if(row.outcome==="report") assert.deepEqual(row.issues,gradeAnswer(item.task,row.report));
        else assert.equal(pass,false);
        if(!pass) continue;
        // Check each successful answer against its own group only.
        for(const fact of item.task.facts){
          const section=row.report!.sections.find(s=>s.heading===fact.label.split("=")[0])!;
          assert.ok(section.text.startsWith(fact.label+". "));
          assert.deepEqual([...section.references].sort((a,b)=>a-b),fact.sources);
        }
      }
    }
    assert.deepEqual([...permutations.values()],[2,2,2,2,2,2]);
  }
});

test("the secondary separator check cannot forgive an incorrect value or missing citation",()=>{
  const single=rows.find(r=>r.system==="single" && r.outcome==="report" && r.issues.length===0 && r.report?.sections.every(s=>/^\w+=\w+\. /.test(s.text)))!;
  const replacement=structuredClone(single);
  const index=rows.indexOf(single);
  const score=()=>comparisons(rows.map((row,i)=>i===index ? replacement : row))
    .find(item=>item.task.id===single.id)!.single;
  assert.ok(score().pass);
  const section=replacement.report!.sections[0];
  section.text=section.text.replace(". ","; ");
  assert.equal(score().pass,false);
  assert.equal(score().separatorOnly,true);
  const id=section.references.pop()!;
  assert.equal(score().separatorOnly,false);
  section.references.push(id);
  section.text=section.text.replace(/=\w+;/,"=WRONG;");
  assert.equal(score().separatorOnly,false);
});
