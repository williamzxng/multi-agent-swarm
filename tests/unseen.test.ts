import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scale } from "../lib/scale.ts";
import { blind } from "../lib/blind.ts";
import { transfer } from "../lib/transfer.ts";
import { holdout } from "../lib/holdout.ts";
import { challenges, evidenceCases } from "../lib/challenges.ts";
import { gradeAnswer, gradeFields, scenarios } from "../lib/evals.ts";
import { chooseRoute } from "../lib/routing.ts";
import { asRoutes, pairedSchedule } from "../lib/reasoning-comparison.ts";
import { families, unseen36 } from "../lib/unseen.ts";
import { stages,compare,score } from "../lib/unseen-metrics.ts";
import type { EvaluationResult } from "../lib/server/evaluate.ts";

const raw:EvaluationResult[] = JSON.parse(readFileSync("eval-results/unseen-36.json","utf8")).results;

test("36 unseen questions and three verified targets each, separate from earlier suites",()=>{
  const prior = [...scenarios,...holdout,...transfer,...blind,...scale,...challenges,...evidenceCases];
  assert.deepEqual(Object.values(families).map(list=>list.length),[12,12,12]);
  assert.equal(new Set(unseen36.map(s=>s.question)).size,36);
  for(const s of unseen36) {
    assert.ok(!prior.some(p=>p.id===s.id||p.question===s.question||p.records.join()===s.records.join()));
    assert.equal(s.facts.length,3);
    for(const f of s.facts){
      assert.ok(f.pattern.test(f.label));
      assert.ok(f.sources.length>0 && f.sources.every(id=>s.records[id-1]));
      assert.ok(!s.question.includes(f.label));
    }
  }
});

test("independently recompute the 12 dependent problems from their source quantities",()=>{
  const numeric=[
    [23*12-16,Math.ceil(260/6),Math.ceil(44/8)*73],
    [4*312,1248-24-3*16,1176/24],
    [64-4,60*35,2100*0.85-90],
    [39*16-24,600/25,24*2+11],
    [3*55-5,160*20,3200*.75+48],
    [4310-60,Math.ceil(4250/500),9*7+12],
    [500*.8+300*.4,800-150,520/650*100],
    [140+200,340-40,240*2+60*3],
    [29*3-7,Math.ceil(80/12),7*12-80],
    [87-9,78*11+6*7,Math.ceil(900/400)],
    [695+11*35-65,Math.floor(1015/150),1015%150],
    [1700-44,Math.floor(1656/(3*46)),1656%(3*46)],
  ];
  assert.deepEqual(families.dependent.map(s=>s.facts.map(f=>Number(f.label.split("=")[1]))),numeric);
});

test("regrade every first attempt, and verify the exact reference and team identities",()=>{
  const scheduled = pairedSchedule(unseen36).map(({scenario,system})=>scenario.id+"/"+system);
  assert.equal(raw.length,72);
  assert.deepEqual(raw.map(r=>r.id+"/"+r.system).sort(),scheduled.sort());
  const expanded=asRoutes(raw);
  assert.equal(expanded.length,108);
  for(const scenario of unseen36){
    const results=expanded.filter(r=>r.id===scenario.id);
    assert.deepEqual(results.map(r=>r.system).sort(),["auto","reviewed","single"]);
    const auto=results.find(r=>r.system==="auto")!;
    assert.deepEqual(auto.decision,chooseRoute(scenario.question,scenario.records.length));
    for(const row of results){
      assert.equal(row.model,"gpt-5.4-mini");
      if(row.outcome==="error") assert.ok(row.issues.length>0);
      else assert.deepEqual(row.issues,gradeAnswer(scenario,row.report));
      assert.deepEqual(row.fields,gradeFields(scenario,row.outcome==="error"?undefined:row.report));
      assert.equal(row.timings?.length,row.calls);
      assert.ok(row.timings?.every(t=>t.startMs>=0 && t.endMs>=t.startMs && t.endMs<=row.ms));
    }
  }
  const totals=compare(expanded);
  assert.equal(totals.wins+totals.losses+totals.bothPass+totals.bothMiss,36);
  assert.equal(score(raw).calls,score(expanded.filter(r=>r.system!=="auto")).calls);
});

test("measure true interval intersections and count both Critic rounds",()=>{
  const row={...raw[0],timings:[
    {name:"Analyst",startMs:0,endMs:450},
    {name:"Writer",startMs:50,endMs:200},
    {name:"Critic",startMs:451,endMs:501},
    {name:"Writer",startMs:502,endMs:602},
    {name:"Critic",startMs:603,endMs:643},
  ]};
  assert.deepEqual(stages(row),{jointMs:450,overlapMs:150,criticMs:90});
});
