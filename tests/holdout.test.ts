import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { holdout } from "../lib/holdout.ts";
import { challengeSystems, gradeAnswer, gradeFields, totals, type Result } from "../lib/evals.ts";
import { requestSchema } from "../lib/contracts.ts";

test("independently verify the six new quantitative keys", () => {
  const riders=149-9-23, vans=Math.ceil(riders/12);
  const usage=1040-903, cost=50*3+70*2+(usage-120);
  const times=[18,41,26,34,19,32].sort((a,b)=>a-b);
  const median=(times[2]+times[3])/2;
  const utc=19*60+47+95, local=utc+330;
  const kg=[10,9,6,2,1], score=[19,18,14,5,1];
  const choices=Array.from({length:32},(_,mask)=>{
    const sum=(items:number[])=>items.reduce((n,v,i)=>n+((mask>>i)&1)*v,0);
    return {mask,weight:sum(kg),points:sum(score)};
  }).filter(c=>c.weight<=17).sort((a,b)=>b.points-a.points);
  const best=choices[0];
  assert.ok(best.points>choices[1].points);
  assert.equal(best.mask,0b01110);
  const ballots=[8,7,4+2];
  assert.equal(ballots.indexOf(Math.min(...ballots)),2);
  const values=[
    [riders,vans,12*vans-riders],[usage,cost,cost+19],
    [median,times[5]-times[0],times.filter(t=>t>median).length],
    [utc,local%1440,Math.floor(local/1440)],
    [best.points,17-best.weight,"MINT"],[ballots[0],4,ballots[0]+4],
  ];
  values.forEach((row,i)=>assert.deepEqual(holdout[i].facts.map(f=>f.label.split("=")[1]),row.map(String)));
});

test("holdout export contains one scored attempt per case and architecture",()=>{
  const {results,total}:{results:Result[];total:unknown}=JSON.parse(
    readFileSync(new URL("../eval-results/holdout-first.json",import.meta.url),"utf8"));
  assert.equal(results.length,holdout.length*challengeSystems.length);
  assert.deepEqual(totals(results),total);
  for(const scenario of holdout){
    requestSchema.parse({question:scenario.question,records:scenario.records});
    for(const system of challengeSystems){
      const matching=results.filter(r=>r.id===scenario.id && r.system===system);
      assert.equal(matching.length,1);
      const [r]=matching;
      assert.equal(r.model,"gpt-5.4-mini");
      assert.deepEqual(r.fields,gradeFields(scenario,r.outcome==="error"?undefined:r.report));
      if(r.outcome==="error") assert.ok(r.issues.length);
      else assert.deepEqual(r.issues,gradeAnswer(scenario,r.report));
    }
  }
});
