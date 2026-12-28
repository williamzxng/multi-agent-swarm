import test from "node:test";
import assert from "node:assert/strict";
import { namedFormat } from "../lib/server/structured-report.ts";
import { reviewParts, coversDraft, retainSupportedSections } from "../lib/server/review.ts";
import { resolveReport } from "../lib/server/report-checks.ts";
import { runPipeline } from "../lib/server/pipeline.ts";
import { estimate } from "../lib/cost.ts";
import type { RunEvent } from "../lib/contracts.ts";

const basis = {text:"Eligible entries.", references:[1], commonToAll:false};
const cell = (formulaOrCategory:string, references:number[], dependsOn:string[]=[]) => ({
  formulaOrCategory, references, dependsOn, method:"Apply the stated rules.",
});

test("joint decisions inherit only their dependency chain and explicitly accepted Analyst sources",()=>{
  const {render}=namedFormat(["Red","Green","Blue"],{ Red:[4], Green:[5], Blue:[6] });
  const results={
    Red:{...cell("ONE",[1],["Green"]),usePlan:true},
    Green:{...cell("TWO",[2],["Red"]),usePlan:false},
    Blue:{...cell("THREE",[3]),usePlan:true},
  };
  const draft=render({title:"Allocation",basis,results});
  assert.deepEqual(draft.sections.map(s=>s.references.sort()),[[1,2,4],[1,2,4],[3,6]]);
  for(const name of ["Red","anything"]) assert.throws(()=>render({title:"Bad link",basis,
    results:{...results,Red:{...results.Red,dependsOn:[name]}}}));
});

test("inherited references survive more than six distinct IDs and numeric links are evaluated",()=>{
  const {render}=namedFormat(["Base","Adjusted","Net"]);
  const draft=render({title:"Calculation",basis,results:{
    Base:cell("60+17",[1,2,3,4,5]),Adjusted:cell("Base-4",[6],["Base"]),
    Net:cell("$Adjusted-11",[7,8],["Adjusted"]),
  }});
  const answer=resolveReport(draft,[],[]);
  assert.match(answer.sections[2].text,/Net=62\./);
  assert.deepEqual(answer.sections[2].references.sort(),[1,2,3,4,5,6,7,8]);
  const parts=reviewParts(answer,Array.from({length:8},(_,i)=>({id:i+1,quote:"Verified."})));
  assert.ok(coversDraft({checks:parts.map(({part,references})=>({part,references,verdict:"supported",reason:"Verified."}))},parts));
});

test("rewriting one section preserves another supported section without reviving contested sources",()=>{
  const {render}=namedFormat(["Base","Rate","Net"]);
  const original=render({title:"Calculation",basis,results:{
    Base:cell("11",[1,2]),Rate:cell("8",[3,4]),Net:cell("12",[5,6]),
  }});
  const replacement=structuredClone(original);
  replacement.sections.forEach(section=>section.references.pop());
  replacement.sections[2].text="Net=20. Recalculated.";
  retainSupportedSections(replacement,original,{checks:[original.summary,...original.sections].map((s,part)=>({
    part,references:s.references,verdict:part===2?"revise":"supported",reason:"Test"
  }))});
  assert.deepEqual(replacement.sections.map(s=>s.references),[[1,2],[3],[5]]);
});

test("local reads respect assignments and cost zero while the independent audit still runs",async()=>{
  const events:RunEvent[]=[];
  const calls:string[]=[];
  await runPipeline({question:"Compute linked quantities from the supplied records, including every revision and correction. Fields: Base, Tax, Total.",
    records:Array.from({length:9},(_,i)=>"Item "+(i+1)),mode:"reviewed"},{
      signal:new AbortController().signal,localReads:true,emit:e=>events.push(e),
      generate:async agent=>{
        calls.push(agent.name);
        return {value:null};
      }
  });
  const local=events.filter(e=>e.type==="start"&&e.name==="Researcher");
  assert.equal(local.length,3);
  assert.deepEqual(calls,["Analyst","Writer"]);
  assert.equal(events.at(-1)?.type,"error");
  assert.ok(local.every(e=>e.type==="start" && e.model==="Local record read" && estimate(e.model)===0));
  const ids=events.flatMap(e=>e.type==="message"&&e.message.from.startsWith("Researcher")?e.message.sourceIds:[]);
  assert.deepEqual(ids,[1,2,3,4,5,6,7,8,9]);
});

test("eliminated candidates stay with comparisons and never leak into an unrelated field",()=>{
  const {render}=namedFormat(["Choice","Other","Fee"],undefined,true);
  const results={
    Choice:{...cell("CAFE",[4]),comparesCandidates:true},
    Other:{...cell("HALL",[5]),comparesCandidates:true},
    Fee:{...cell("15",[6]),comparesCandidates:false},
  };
  const candidateSources=[1,2,3];
  const draft=render({title:"Venues",basis:{...basis,candidateSources},results});
  assert.deepEqual(draft.sections.map(s=>s.references.sort()),[[1,2,3,4],[1,2,3,5],[6]]);
  assert.throws(()=>render({title:"Venues",basis:{...basis,candidateSources:[1234]},results}));
  assert.doesNotThrow(()=>render({title:"Venues",basis:{...basis,candidateSources:[]},results}));
});

test("practice flags preserve both the source ID and the original evidence",async()=>{
  const { nonProductionExamples } = await import("../lib/server/evidence-audit.ts");
  const records = [{id:7,quote:"Training set"}, {id:1,text:"Recorded production result."},
    {id:4,text:"Warm-up observation"}, {id:9,quote:"The trial was conducted in real conditions."}];
  const before = structuredClone(records);
  assert.deepEqual(nonProductionExamples(records),[7,4]);
  assert.deepEqual(records,before);
});

test("a summary and its explanation can cite more than six records directly",()=>{
  const { render }=namedFormat(["Result"]);
  const references=[1,2,3,4,5,6,7,8];
  const draft=render({title:"Exclusions", basis:{...basis,references},
    results:{ Result:{method:"Use only active entries.",formulaOrCategory:"30",references} }});
  assert.deepEqual(draft.summary.references,references);
  assert.deepEqual(draft.sections[0].references,references);
});
