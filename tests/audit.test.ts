import test from "node:test";
import assert from "node:assert/strict";
import { selectionAudit, scopeAudit, reviewAudit } from "../lib/server/evidence-audit.ts";
import { runPipeline } from "../lib/server/pipeline.ts";
import { coversDraft, anchored } from "../lib/server/review.ts";
import type { RunEvent } from "../lib/contracts.ts";

test("research classification covers exactly the assignment and derives empty handoffs",()=>{
  const {render}=selectionAudit([4,7],true);
  const base = { recipient:"Analyst", summary:"No observations" };
  assert.equal(render({...base,rows:{record4:"exclude",record7:"exclude"}}).findings.length,0);
  assert.deepEqual(render({...base,rows:{record4:"uncertain",record7:"exclude"}}),
    {findings:[{id:4,quote:"FULL"}],handoff:"Analyst",summary:base.summary});
  assert.throws(()=>render({...base,rows:{record4:"use",record9:"use"}}));
  assert.throws(()=>render({...base,rows:{record4:"use"}}));
});

test("audit refuses unknown exclusions and protects explicitly used dependencies",()=>{
  const {render}=scopeAudit(["Scale"],[{id:2,quote:"Fact"},{id:3,quote:"Unrelated"}]);
  const data={alreadyApplied:[],startingPoint:"Baseline",plan:{Scale:{references:[2],method:"Direct reading"}}};
  assert.throws(()=>render({...data,excluded:[9]}));
  assert.deepEqual(render({...data,excluded:[2,3]}).excluded,[3]);
});

test("review checks are bound to draft parts, with quotes still required to authorise changes",()=>{
  const parts=[0,1].map(part=>({part,heading:"Test",text:"A claim.",references:[2],evidence:[{id:2,quote:"Official record."}]}));
  const {render}=reviewAudit(parts);
  const pass = {quantity:"other",verdict:"supported",reason:"Follows from the record."};
  assert.throws(()=>render({part0:pass}));
  const review=render({part0:pass,part1:{quantity:"other",verdict:"revise",reason:"No evidence given."}});
  assert.ok(coversDraft(review,parts));
  assert.ok(!anchored(review.checks[1],parts));
});

test("neither an Analyst nor a Researcher can suppress a source alone", async()=>{
  const events:RunEvent[]=[];
  await runPipeline({question:"Compare these numbered records and use the supplied observations for both requested results. Fields: Left, Right.",records:Array.from({length:7},(_,i)=>"Observation "+(i+1)),mode:"orchestrated"},{
    signal:new AbortController().signal,emit:e=>events.push(e),generate:async(agent,input)=>{
      if(agent.name==="Orchestrator")return {value:{route:"analysis",assignments:[{focus:"Early",sourceIds:[1,2,3,4]},{focus:"Late",sourceIds:[5,6,7]}]}};
      if(agent.name==="Researcher")return {value:{ findings:(input as {sources:{id:number}[]}).sources.filter(s=>s.id!==2&&s.id!==3).map(({id})=>({id,quote:"FULL"})) }};
      if(agent.name==="Analyst")return {value:{insights:[{text:"First reading.",references:[1]}],excluded:[2,4]}};
      return {value:null};
    }});
  const step=events.find(e=>e.type==="start"&&e.name==="Writer");
  assert.ok(step?.type==="start");
  assert.deepEqual((step.input as {findings:{id:number}[]}).findings.map(f=>f.id),[1,3,4,5,6,7]);
});

test("an invalidation notice remains available even when the affected row is irrelevant",async()=>{
  const {governingRecords}=await import("../lib/server/evidence-audit.ts");
  assert.deepEqual(governingRecords([{id:5,quote:"Lot Q was withdrawn."},{id:6,quote:"Lot Q shipped 11 units."},{id:7,quote:"A later correction applies to all Q units."}]),[5,7]);
});

test("review cannot clear fractional whole items or reject a legitimate fractional measurement",()=>{
  const parts=[0,1,2].map(part=>({part,heading:"Amount",text:"Amount=4.25. From the readings.",
    references:[1,2],evidence:[{id:1,quote:"The count was measured."},{id:2,quote:"A change occurred before measurement."}]}));
  const {render}=reviewAudit(parts);
  const pass={verdict:"supported",reason:"Looks good."};
  const review=render({part0:{...pass,quantity:"other"},part1:{...pass,quantity:"wholeItems"},part2:{...pass,quantity:"measurement"}});
  assert.deepEqual(review.checks.map(c=>c.verdict),["supported","revise","supported"]);
  assert.ok(anchored(review.checks[1],parts));
  assert.ok(coversDraft(review,parts));
});

test("direct-only reviewed batches cannot skip the timeline audit on broad named requests",async()=>{
  const events:RunEvent[]=[];
  const records=["Opening count is 45 units.","An earlier delivery brought 12 units before the count.",
    "Three sent later.","Observation D.","Observation E.","Observation F.","Observation G."];
  await runPipeline({question:"Report the ending balance and the number of complete packages of two units given all eligible observations. Fields: Balance, Packages.",records,mode:"reviewed"},{
    signal:new AbortController().signal,emit:e=>events.push(e),generate:async(agent,input)=>{
      if(agent.name==="Researcher")return {value:{handoff:"Writer",summary:"Direct data.",
        findings:(input as {sources:{id:number}[]}).sources.map(({id})=>({id,quote:"FULL"}))}};
      if(agent.name==="Analyst")return {value:{insights:[{text:"Only subsequent changes count.",references:[1,3]}],alreadyApplied:[2]}};
      return {value:null};
    }});
  const starts=events.filter(e=>e.type==="start");
  assert.deepEqual(starts.map(e=>e.name),["Researcher","Researcher","Researcher","Analyst","Writer"]);
  assert.deepEqual((starts[4].input as {findings:{id:number}[]}).findings.map(f=>f.id),[1,3,4,5,6,7]);
  assert.ok(events.some(e=>e.type==="message" && e.message.to==="Analyst" && e.message.from==="Server"));
});
