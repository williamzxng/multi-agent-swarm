import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { citationCases } from "../lib/citation-cases.ts";
import { scale } from "../lib/scale.ts";
import { blind } from "../lib/blind.ts";
import { regression } from "../lib/regression.ts";
import { challengeSystems, gradeAnswer, gradeFields, totals, type Result } from "../lib/evals.ts";
import { measurements } from "../lib/server/tools/index.ts";
import { requestSchema } from "../lib/contracts.ts";

test("independent recomputation of new numeric targets",()=>{
  const sheets=349+7*16-57-11;
  const depths=[12,15,21,18,24,30].sort((a,b)=>a-b);
  const mean=depths.reduce((a,b)=>a+b,0)/depths.length;
  const energy=2*480*(75-15)/100, watts=90+3*18;
  const weight=14*6, a=weight*4*(weight>80?.75:1)+20, b=14*17+42;
  const weighted=(86*50+70*30+95*20)/100;
  const flow=32+9-5, duration=(1830-390)/flow;
  const one=(11-2)*7, two=9*10-6;
  const distance=135+15, fuel=(145*8+distance*6)/100;
  const answers=[
    [sheets,Math.floor(sheets/6),sheets%6],
    [(depths[2]+depths[3])/2,mean,depths.filter(x=>x<mean).length],
    [energy,watts,Math.floor(60*energy/watts)],
    [a,b,Math.abs(b-a)],[weighted,weighted-4,weighted-4-65],
    [flow,duration,5*duration],[one,two,one+two+13],
    [145+distance,fuel,Math.ceil(fuel*2.4)],
  ];
  answers.forEach((row,i)=>assert.deepEqual(blind[i].facts.map(f=>f.label.split("=")[1]),row.map(String)));
});

test("new logic targets follow from the substitutions, catalogue, roster and priority rules",()=>{
  const checkout=(signed:boolean,trained:boolean,present:boolean,suspended:boolean)=>
    !suspended && signed && (trained||present)?"RELEASE":"HOLD";
  const keys:Record<string,string>={K:"AZURE",M:"RUST",P:"OLIVE"};
  const codes:Record<number,string>={92:"K",76:"M",54:"P"};
  const ids=[92,76,54];
  [ids[0],ids[2]]=[ids[2],ids[0]];
  const possible=["ASA","CAL"].flatMap(d=>["ASA","BEA"].map(m=>[d,m,"BEA"]))
    .filter(row=>new Set(row).size===3);
  assert.equal(possible.length,1);
  const route=(battery:boolean,alarm:boolean,maintenance:boolean)=>
    maintenance?"WEST":alarm?"SOUTH":battery?"EAST":"NORTH";
  const answers=[
    [checkout(true,false,true,false),checkout(false,true,true,false),checkout(true,true,false,true)],
    ids.map(id=>keys[codes[id]]),possible[0],
    [route(true,true,false),route(false,true,true),route(true,false,false)],
  ];
  answers.forEach((row,i)=>assert.deepEqual(blind[i+8].facts.map(f=>f.label.split("=")[1]),row));
});

const timing = regression.filter(s=>s.id==="timing");
for(const [file,suite] of [
  ["citation-status",scale.filter(s=>s.id==="turbine")],
  ["citation-followup",citationCases],["citation-timing",timing],
  ["citation-timing-amended",timing],["citation-timing-scope",timing],
  ["swarm-regression-v1",regression],["swarm-regression-v2",regression],
  ["lean-matched",blind],["swarm-scale-first",scale],
  ["swarm-audit-final",regression],["swarm-audit-rerun",regression],["swarm-blind-first",blind],
] as const){
  test(file+" records one unfiltered attempt per architecture and scenario",()=>{
    const {results,total}:{results:Result[];total:unknown}=JSON.parse(
      readFileSync(new URL("../eval-results/"+file+".json",import.meta.url),"utf8"));
    assert.equal(results.length,suite.length*challengeSystems.length);
    assert.deepEqual(totals(results),total);
    for(const scenario of suite){
      const {question,records}=scenario;
      requestSchema.parse({question,records});
      assert.deepEqual(measurements(question,records.map((quote,i)=>({id:i+1,quote}))),[]);
      for(const system of challengeSystems){
        const rows=results.filter(r=>r.id===scenario.id && r.system===system);
        assert.equal(rows.length,1);
        const [r]=rows;
        assert.equal(r.model,"gpt-5.4-mini");
        assert.deepEqual(r.fields,gradeFields(scenario,r.outcome==="error"?undefined:r.report));
        if(r.outcome==="error") assert.ok(r.issues.length);
        else assert.deepEqual(r.issues,gradeAnswer(scenario,r.report));
      }
    }
  });
}

test("the post-benchmark Critic check contains every previous question, kept apart from first attempts",()=>{
  const {results,total}:{results:Result[];total:unknown}=JSON.parse(
    readFileSync(new URL("../eval-results/swarm-review-guard.json",import.meta.url),"utf8"));
  const cases=[...regression,...blind];
  assert.equal(results.length,cases.length);
  assert.deepEqual(totals(results),total);
  for(const scenario of cases){
    const rows=results.filter(r=>r.id===scenario.id && r.system==="reviewed");
    assert.equal(rows.length,1);
    const [row]=rows;
    assert.equal(row.model,"gpt-5.4-mini");
    assert.deepEqual(row.fields,gradeFields(scenario,row.outcome==="error"?undefined:row.report));
    if(row.outcome==="error") assert.ok(row.issues.length);
    else assert.deepEqual(row.issues,gradeAnswer(scenario,row.report));
  }
});
