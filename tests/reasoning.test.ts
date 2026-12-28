import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { zodTextFormat } from "openai/helpers/zod";
import { asRoutes, pairedSchedule } from "../lib/reasoning-comparison.ts";
import { chooseRoute } from "../lib/routing.ts";
import { arbitration, differences, operandGaps, resultSummary } from "../lib/server/reasoning.ts";
import { gradeAnswer, gradeFields } from "../lib/evals.ts";
import { scale } from "../lib/scale.ts";
import { runPipeline } from "../lib/server/pipeline.ts";
import type { EvaluationResult } from "../lib/server/evaluate.ts";
import type { Generate } from "../lib/server/openai.ts";
import type { Report, RunEvent } from "../lib/contracts.ts";
import { namedFormat } from "../lib/server/structured-report.ts";
import { handoffs } from "../lib/trace.ts";

const {question,records} = scale[0];
const task = {question,records,mode:"reviewed" as const};
function draft(usable = "15850", source=1): Report {
  return {
    title: "Delivery", summary:{text:"Retail packing.",references:[source]},
    sections:["Usable","Bags","Remainder"].map((heading,i)=>({
      heading, text: heading + "=" + [usable,"42","100"][i] + ". Measured after inspection.",references:[source],
    })),
  };
}
const supported = (r:Report) => [r.summary,...r.sections].map(({references},part)=>({
  part, references, verdict:"supported" as const, reason:"Checked.",
}));
async function execute(generate: Generate, stepMs?:number) {
  const events:RunEvent[] = [];
  await runPipeline(task, {signal:new AbortController().signal, localReads:true, generate, stepMs, emit:e=>events.push(e)});
  return events;
}

test("independent drafts overlap, have isolated inputs and reach the Critic after arithmetic", async()=>{
  const {promise, resolve} = Promise.withResolvers<void>();
  const inputs:unknown[] = [];
  const events = await execute(async(agent,input)=>{
    inputs.push(input);
    if(agent.name==="Analyst") {
      (input as {findings:{quote:string}[]}).findings[0].quote = "Private note";
      await promise;
      return {value:draft("{{15800+50}}")};
    }
    if(agent.name==="Writer") {
      resolve();
      return {value:draft("15800",2)};
    }
    return {value:{selected:"Analyst",checks:supported(draft())}};
  });
  assert.equal(inputs.length,3);
  const writerInput = inputs[1] as {tasks:string[]; findings:{quote:string}[]};
  assert.deepEqual(writerInput.tasks,["Usable","Bags","Remainder"]);
  assert.equal(writerInput.findings[0].quote,records[0]);
  assert.deepEqual(Object.keys(writerInput).sort(),["findings","independent","question","tasks"]);
  const criticInput = inputs[2] as {candidates:{Analyst:{calculations:unknown[]}; Writer:{calculations:unknown[]}}};
  assert.equal(criticInput.candidates.Analyst.calculations.length,1);
  assert.equal(criticInput.candidates.Writer.calculations.length,0);
  assert.deepEqual(events.find(e=>e.type==="cross-check")?.check,{
    selected:"Analyst",candidates:2,changed:["Usable"],citations:writerInput.tasks,
  });
  const last = events.at(-1);
  assert.ok(last?.type==="draft");
  const expected=draft();
  resultSummary(expected);
  assert.deepEqual(last.report,expected);
  const links=handoffs(events,"reviewed");
  for (const who of ["Writer 1","Analyst"]) {
    assert.ok(links.some(l=>l.from===who && l.to==="Critic 1"));
    assert.ok(links.some(l=>l.from.startsWith("Researcher") && l.to===who));
  }
  assert.ok(!links.some(l=>l.from==="Analyst" && l.to==="Writer 1"));
});

test("arbitration binds citations to the chosen draft even with different section counts",()=>{
  const findings = records.map((quote,i)=>({quote,id:i+1}));
  const pair = {Analyst:{report:draft(),calculations:[]},Writer:{report:draft("15850",2),calculations:[]}};
  assert.deepEqual(differences(pair,["Usable"]),{changed:[],citations:["Usable"]});
  const verdict={quantity:"other",verdict:"supported",reason:"Checked."};
  const verdicts={part0:verdict,part1:verdict,part2:verdict,part3:verdict};
  const audit=arbitration(pair,findings);
  zodTextFormat(audit.selection,"critic");
  assert.deepEqual(audit.render({selected:"Writer",verdicts}).checks, supported(pair.Writer.report));
  assert.throws(()=>audit.render({selected:"Writer",verdicts:{...verdicts,part0:{...verdict,references:[1]}}}));
  pair.Analyst.report.sections.pop();
  const other=arbitration(pair,findings);
  zodTextFormat(other.selection,"critic");
  assert.deepEqual(other.render({choice:{Analyst:{part0:verdict,part1:verdict,part2:verdict}}}).checks,supported(pair.Analyst.report));
  assert.throws(()=>other.render({choice:{Analyst:verdicts}}));
});

test("a missing field, incompatible citation or computation error cannot contaminate a valid peer",async()=>{
  for (const bad of [draft("123",9),draft("{{4/0}}"),{...draft(),sections:draft().sections.slice(1)}]){
    const events=await execute(async agent=>({value:agent.name==="Writer"?bad:agent.name==="Analyst"?draft():{checks:supported(draft())}}));
    assert.equal(events.at(-1)?.type,"draft");
    assert.equal(events.find(e=>e.type==="branch-error")?.name,"Writer");
    assert.equal(events.find(e=>e.type==="cross-check")?.check.candidates,1);
    const check=events.find(e=>e.type==="start"&&e.name==="Critic");
    assert.ok(check?.type==="start" && !("candidates" in (check.input as object)));
  }
  const failed=await execute(async()=>({value:draft("1",9)}));
  assert.equal(failed.at(-1)?.type,"error");
  assert.ok(!failed.some(e=>e.type==="start" && e.name==="Critic"));
});

test("one slow peer can time out and the remaining draft still gets checked",async()=>{
  const events=await execute(async agent=>{
    if(agent.name==="Analyst") await new Promise(resolve=>setTimeout(resolve,25));
    return {value:agent.name==="Critic"?{checks:supported(draft())}:draft()};
  },10);
  assert.match(events.find(e=>e.type==="branch-error")?.message??"",/Time limit/);
  assert.equal(events.find(e=>e.type==="cross-check")?.check.selected,"Writer");
  assert.equal(events.at(-1)?.type,"draft");
});

test("one evidence-backed revision can use the alternative without restarting the team",async()=>{
  let reviews=0;
  const events=await execute(async(agent,input)=>{
    if(agent.name==="Critic"){
      const checks = supported(draft());
      if(++reviews===1) return {value:{selected:"Analyst",checks:checks.map(c=>c.part===1 ? {...c,verdict:"revise",
        reason:'[1] "The delivery weighed" Recalculate with the correct starting weight.'}:c)}};
      return {value:{checks}};
    }
    if("alternative" in (input as object)) return {value:draft()};
    return {value:agent.name==="Writer"?draft("500"):draft("200")};
  });
  assert.equal(reviews,2);
  assert.deepEqual(events.filter(e=>e.type==="start").filter(e=>e.name!=="Researcher").map(e=>e.name),
    ["Analyst","Writer","Critic","Writer","Critic"]);
  const last=events.at(-1);
  assert.ok(last?.type==="draft"&&!last.disputed);
  const expected=draft();
  resultSummary(expected);
  assert.deepEqual(last.report,expected);
});

for (const run of ["first","second","36"]) test("paired "+run+" export contains each control and team attempt once",()=>{
  const raw:EvaluationResult[]=JSON.parse(readFileSync("eval-results/reasoning-"+run+".json","utf8")).results;
  const key=(r:{id:string;system:string})=>r.id+"/"+r.system;
  assert.equal(raw.length,72);
  assert.deepEqual(raw.map(key).sort(),pairedSchedule().map(({scenario,system})=>key({id:scenario.id,system})).sort());
  const expanded=asRoutes(raw);
  for(const s of scale) {
    const rows=expanded.filter(r=>r.id===s.id);
    assert.deepEqual(rows.map(r=>r.system).sort(),["auto","reviewed","single"]);
    assert.deepEqual(rows.find(r=>r.system==="auto")?.decision,chooseRoute(s.question,s.records.length));
    for(const r of rows){
      assert.equal(r.model,"gpt-5.4-mini");
      if(r.outcome==="error") assert.ok(r.issues.length);
      else assert.deepEqual(r.issues,gradeAnswer(s,r.report));
      assert.deepEqual(r.fields,gradeFields(s,r.outcome==="error"?undefined:r.report));
    }
  }
});

test("an operand with unique evidence raises a hint without automatically adding a source",()=>{
  const calculations = [{formula:"15000+850",result:15850},{formula:"42",result:42},{formula:"100",result:100}];
  const pair = {Analyst:{report:draft(),calculations},Writer:{report:draft(),calculations}};
  pair.Writer.report.sections[0].references.push(2);
  const findings=[{id:1,quote:"Started with 15000 g."},{id:2,quote:"Added 850 g."}];
  assert.deepEqual(operandGaps(pair,findings),[{name:"Analyst",field:"Usable",operand:"850",id:2}]);
  assert.deepEqual(pair.Analyst.report.sections[0].references,[1]);
  assert.deepEqual(operandGaps(pair,[...findings,{id:3,quote:"Previous size was 850 g."}]),[]);
});

test("a summary lists only resolved answers and cannot conceal an uncited paragraph",()=>{
  const report=draft();
  report.sections[1].references=[1,2,4,5];
  resultSummary(report);
  assert.equal(report.summary.text,"Usable — 15850 · Bags — 42 · Remainder — 100");
  assert.deepEqual(report.summary.references,[1,2,4,5]);
  assert.ok(gradeFields(scale[0],report).uncited.includes("Usable=15850"));
  const cell={references:[1],method:"First value",formulaOrCategory:"350",dependsOn:[]};
  const fmt=namedFormat(["X","Y"],undefined,false,true);
  const result=fmt.render({title:"Report",results:{X:cell,Y:cell}});
  assert.equal(result.sections.length,2);
  assert.throws(()=>fmt.render({title:"Report",basis:{text:"Irrelevant"},results:{X:cell,Y:cell}}));
});

test("a disagreement requires comparing the conflicting outputs before selecting",()=>{
  const pair={Analyst:{report:draft("12"),calculations:[]},Writer:{report:draft(),calculations:[]}};
  const audit=arbitration(pair,records.map((quote,i)=>({id:i+1,quote})));
  const verdict={quantity:"other",verdict:"supported",reason:"Checked."};
  const decision={selected:"Writer",verdicts:{part0:verdict,part1:verdict,part2:verdict,part3:verdict}};
  assert.throws(()=>audit.render(decision));
  assert.equal(audit.render({...decision,comparison:["Record one gives the full mass."]}).selected,"Writer");
});
