import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { blind } from "../lib/blind.ts";
import { challenges, evidenceCases } from "../lib/challenges.ts";
import type { RunEvent } from "../lib/contracts.ts";
import { divisible36, divisibleSchedule, strategies } from "../lib/divisible.ts";
import { compareSpeed, measure, verified } from "../lib/divisible-metrics.ts";
import { gradeAnswer, gradeFields, scenarios } from "../lib/evals.ts";
import { holdout } from "../lib/holdout.ts";
import { partitions } from "../lib/partitions.ts";
import { asRoutes } from "../lib/reasoning-comparison.ts";
import { chooseRoute } from "../lib/routing.ts";
import { scale } from "../lib/scale.ts";
import { evaluate, type EvaluationResult } from "../lib/server/evaluate.ts";
import { answerFormat } from "../lib/server/parallel-answers.ts";
import { runPipeline, safeError } from "../lib/server/pipeline.ts";
import { transfer } from "../lib/transfer.ts";
import { unseen36 } from "../lib/unseen.ts";

const signal = new AbortController().signal;
const task = divisible36[0];
const usage = {input:100, output:50};

test("Auto splits explicit independent groups, preserving requested order and source numbers",()=>{
  const records=["[Lake] 10", "[Hill] 7", "[Lake] 13", "[Hill] 9"];
  const question="Report the total for each site. Fields: Hill, Lake.";
  assert.deepEqual(partitions(question,records),[{field:"Hill",ids:[2,4]},{field:"Lake",ids:[1,3]}]);
  assert.equal(chooseRoute(question,records).mode,"parallel");
  assert.equal(chooseRoute(question+" Double-check the results.",records).mode,"reviewed");
  assert.equal(chooseRoute("What is the total?",records).mode,"single");
  assert.equal(chooseRoute("Get the total for each site and the grand total.",records).mode,"single");
  assert.equal(chooseRoute("Rank the results for each site.",records).mode,"reviewed");
  assert.equal(partitions(question,[...records,"Unlabelled rule for both"]),null);
  assert.equal(partitions(question,["[Lake] 10","[Pond] 13"]),null);
  assert.equal(partitions("For each site",["constructor: x","South: x"]),null);
  assert.equal(partitions("For each site",["[A] x","[B] y","[C] z","[D] q","[E] r"]),null);
  assert.equal(partitions("For each record",["a","b","c","d"])?.length,4);
});

function cell(field:string, formulaOrCategory:string, references:number[]) {
  return answerFormat(field).render({results:{[field]:{formulaOrCategory, references, method:"Deduct refunds and expenses"}}});
}

test("the local formatter tolerates only the assigned prefix and refuses extra assignments",()=>{
  assert.equal(cell("East","East: YES",[1]).sections[0].text,"East=YES. Deduct refunds and expenses");
  assert.match(cell("East","East={{2+7}}",[1]).sections[0].text,/^East=\{\{2\+7\}\}/);
  assert.throws(()=>cell("East","West=8",[1]));
  assert.throws(()=>cell("East","East=1=2",[1]));
  assert.throws(()=>cell("East","YES",[]));
});

test("Auto runs two isolated Writers concurrently, calculating and joining in request order",async()=>{
  const events:RunEvent[]=[];
  const seen:string[]=[];
  let release!:()=>void;
  const ready=new Promise<void>(resolve=>{release=resolve});
  const run=runPipeline({question:task.question,records:task.records,mode:"auto"},{
    signal,emit:e=>events.push(e),generate:async(agent,input)=>{
      const {partition,findings,question}=input as {partition:string;findings:{id:number;quote:string}[];question:string};
      const first=partition==="Atrium";
      seen.push(partition);
      assert.equal(agent.name,"Writer");
      assert.ok(!question.includes(first?"Garden":"Atrium"));
      assert.deepEqual(findings.map(f=>f.id),first?[1,3,5,7]:[2,4,6,8]);
      assert.ok(findings.every(f=>f.quote.startsWith("["+partition+"]")));
      if(first) await ready;
      return {value:cell(partition,first?"Atrium=(93-7)*24-110":"(125-5)*17-153",findings.map(f=>f.id)),usage};
    },
  });
  assert.deepEqual(seen,["Atrium","Garden"]);
  release();
  await run;
  const last=events.at(-1);
  assert.ok(last?.type==="report");
  assert.deepEqual(last.report.sections.map(s=>s.heading),["Atrium","Garden"]);
  assert.deepEqual(gradeAnswer(task,last.report),[]);
  assert.equal(events.filter(e=>e.type==="finish").length,2);
});

test("out-of-group citations fail the workflow while retaining validated sections",async()=>{
  const row=await evaluate(task,"parallel",async(_,input)=>{
    const {partition}=input as {partition:string};
    return {value:cell(partition,"(93-7)*24-110",[1,3,5,7]),usage};
  },signal);
  assert.equal(row.outcome,"error");
  assert.equal(row.calls,2);
  assert.equal(row.tokens,300);
  assert.deepEqual(row.report?.sections.map(s=>s.heading),["Atrium"]);
  assert.equal(verified(row),false);
});

test("rate limit diagnostics retain a safe duration without exposing account details",()=>{
  const message=safeError({status:429,message:"project PRIVATE reached limit (TPM), try again in 1.2s."});
  assert.match(message,/per-minute rate limit.*1\.2s/);
  assert.ok(!message.includes("PRIVATE"));
  assert.match(safeError({status:429,code:"insufficient_quota"}),/quota/);
});

test("36 fresh questions each partition into independent disjoint and exhaustive groups",()=>{
  const earlier=[...scenarios,...challenges,...evidenceCases,...holdout,...blind,...scale,...transfer,...unseen36];
  assert.equal(new Set(divisible36.map(s=>s.question)).size,36);
  for(const width of [2,3,4]) assert.equal(divisible36.filter(s=>s.facts.length===width).length,12);
  for(const s of divisible36) {
    assert.ok(!earlier.some(p=>p.id===s.id || p.question===s.question || p.records.join()===s.records.join()));
    assert.deepEqual(partitions(s.question,s.records),s.facts.map(f=>({field:f.label.split("=")[0],ids:f.sources})));
    assert.deepEqual(s.facts.flatMap(f=>f.sources).sort((a,b)=>a-b),s.records.map((_,i)=>i+1));
    assert.ok(s.facts.every(f=>!s.question.includes(f.label) && f.pattern.test(f.label)));
  }
});

function load(name:string):EvaluationResult[] {
  return JSON.parse(readFileSync("eval-results/divisible-"+name+".json","utf8")).results;
}
test("regrade first attempts and verify genuine overlap, unique spend and paired timing",()=>{
  const raw=load("36");
  const scheduled=divisibleSchedule().map(({scenario,system})=>scenario.id+"/"+system);
  assert.equal(raw.length,108);
  assert.deepEqual(raw.map(r=>r.id+"/"+r.system).sort(),scheduled.sort());
  const rows=asRoutes(raw);
  assert.equal(rows.length,144);
  assert.equal(measure(raw).cost.missing,0);
  assert.equal(measure(raw).calls,measure(rows.filter(r=>r.system!=="auto")).calls);
  for(const s of divisible36) {
    const set=rows.filter(r=>r.id===s.id);
    assert.deepEqual(set.map(r=>r.system).sort(),[...strategies,"auto"].sort());
    assert.deepEqual(set.find(r=>r.system==="auto")?.decision,chooseRoute(s.question,s.records));
    for(const r of set) {
      if(r.outcome==="error") assert.ok(r.issues.length);
      else assert.deepEqual(r.issues,gradeAnswer(s,r.report));
      assert.deepEqual(r.fields,gradeFields(s,r.outcome==="error"?undefined:r.report));
      assert.equal(r.timings?.length,r.calls);
      assert.ok(r.timings?.every(t=>t.startMs>=0 && t.endMs>=t.startMs && t.endMs<=r.ms));
      if(r.system==="parallel") {
        const spans=r.timings!;
        assert.equal(spans.length,s.facts.length);
        assert.ok(Math.max(...spans.map(t=>t.startMs)) < Math.min(...spans.map(t=>t.endMs)));
      }
    }
  }
  assert.deepEqual(compareSpeed(rows),{pairs:36,wins:30,both:10,correctWins:8});
  assert.deepEqual([...strategies,"auto"].map(m=>measure(rows.filter(r=>r.system===m)).correct),[35,11,31,12]);
});
test("retry uses the identical 72 controls and excludes missing costs",()=>{
  const controls=(r:EvaluationResult)=>(r.decision?.mode??r.system)!=="parallel";
  const rerun=load("second");
  assert.equal(rerun.filter(controls).length,72);
  assert.deepEqual(rerun.filter(controls),load("36").filter(controls));
  assert.equal(measure(rerun).cost.missing,10);
  assert.deepEqual(compareSpeed(asRoutes(rerun)),{pairs:36,wins:26,both:20,correctWins:13});
});

test("replay all 70 available worker answers through the current formatter and bounded calculator", async()=>{
  // Failed calls have no recorded expression. Never fill gaps from the answer key.
  const {resolveReport}=await import("../lib/server/report-checks.ts");
  let checked=0;
  for(const row of asRoutes(load("36")).filter(r=>r.system==="parallel")){
    const s=divisible36.find(s=>s.id===row.id)!;
    for(const section of row.report?.sections??[]){
      const {heading,references,text}=section;
      const [assignment,...method]=text.split(". ");
      const value=assignment.slice(heading.length+1);
      const formulaOrCategory=Number.isFinite(Number(value))
        ? row.calculations?.find(c=>c.result===Number(value))?.formula : value;
      assert.ok(formulaOrCategory);
      const report=answerFormat(heading).render({results:{[heading]:{
        references,method:method.join(". "),formulaOrCategory,
      }}});
      const evidence=references.map(id=>({id,quote:s.records[id-1]}));
      assert.deepEqual(resolveReport(report,evidence,[]).sections,[section]);
      checked++;
    }
  }
  assert.equal(checked,70);
});

test("SDK sends only the assigned records, and the server renders the single-field response",async()=>{
  const {default:OpenAI}=await import("openai");
  const {openAITransport}=await import("../lib/server/openai.ts");
  const client=new OpenAI({apiKey:"offline",fetch:async(url,init)=>{
    const request=await new Request(url,init).json();
    const data=JSON.parse(request.input[0].content);
    const field=data.partition;
    assert.deepEqual(Object.keys(request.text.format.schema.properties.results.properties),[field]);
    assert.deepEqual(Object.keys(data).sort(),["bindings","findings","partition","question"]);
    assert.deepEqual(data.bindings.map((v:{source:number})=>v.source),data.findings.map((f:{id:number})=>f.id));
    assert.equal(request.store,false);
    assert.ok(data.findings.every((f:{quote:string})=>f.quote.startsWith("["+field+"]")));
    const value={results:{[field]:{method:"Remove refunds and costs",
      references:data.findings.map((f:{id:number})=>f.id),
      formulaOrCategory:field==="Atrium"?"(93-7)*24-110":"Garden=(125-5)*17-153"}}};
    return Response.json({object:"response",status:"completed",
      output:[{type:"message",role:"assistant",content:[{type:"output_text",text:JSON.stringify(value)}]}]});
  }});
  const row=await evaluate(task,"auto",openAITransport(client),signal);
  assert.equal(row.calls,2);
  assert.ok(verified(row));
});

test("credit exhaustion is a billing error even when the provider returns HTTP 429 with a short delay",async()=>{
  const {default:OpenAI}=await import("openai");
  const {openAITransport}=await import("../lib/server/openai.ts");
  const {writer}=await import("../lib/server/agents.ts");
  let calls=0;
  const client=new OpenAI({apiKey:"offline",fetch:async()=>{
    calls++;
    return Response.json({error:{message:"PRIVATE",code:"credit_balance_exhausted",type:"insufficient_quota"}},
      {status:429,headers:{"retry-after":"0"}});
  }});
  await assert.rejects(openAITransport(client)(writer,{},signal),e=>/credits exhausted/.test(safeError(e)) && !safeError(e).includes("PRIVATE"));
  assert.equal(calls,1);
});

test("source-bound decisions cover exact thresholds, multiple conditions, negative inputs and unknown symbols",()=>{
  const findings=["[One] First 72", "[One] Signed adjustment -5", "[One] Floor 60", "[One] Ceiling 67"]
    .map((quote,i)=>({id:i+1,quote}));
  const format=answerFormat("One",findings);
  const check=(formulaOrCategory:string,references=[1,2,3,4])=>format.render({
    results:{One:{method:"Apply both limits",references,formulaOrCategory}},
  }).sections[0].text;
  assert.match(check("A+B>=C && A+B<=D ? GOOD : BAD"),/^One=GOOD\./);
  assert.match(check("A+B<D?YES:NO"),/^One=NO\./);
  assert.throws(()=>check("A+B<D?YES:NO",[1,2]));
  assert.throws(()=>check("A+Z<D?YES:NO"));
  assert.throws(()=>check("A+9999<D?YES:NO"));
  assert.throws(()=>check("process.exit(A)>B?YES:NO"));
});

test("recover a rejected expression using only matching input roles, retaining spend and group-local citations",async()=>{
  for(const invalid of ["999*77","2+/3","0"]){
    const row=await evaluate(task,"parallel",async(_,input)=>{
      const {partition}=input as {partition:string};
      return {value:partition==="Atrium"?cell("Atrium","(93-7)*24-110",[1,3,5,7]):cell("Garden",invalid,[2,4,6,8]),usage};
    },signal);
    assert.ok(verified(row));
    assert.equal(row.recoveries?.length,1);
    assert.deepEqual(row.report?.sections[1].references,[2,4,6,8]);
    assert.match(row.report!.sections[1].text,/Garden=1887\. Calculated from \(125-5\)\*17-153/);
    assert.equal(row.calls,2);
    assert.equal(row.tokens,300);
  }
});

test("never borrow a formula across different units, conflicting rules, permission failures or missing evidence",async()=>{
  const {groupMath,recover,template}=await import("../lib/server/group-math.ts");
  const table=(units:string)=>groupMath([{id:1,quote:"[Area] Length 26 "+units},{id:3,quote:"[Area] Width 15 "+units}],"Find area")!;
  const group=table("cm"), product={group,expr:"A*B"};
  assert.equal(recover([product],table("m")),undefined);
  assert.equal(recover([product,{group,expr:"A+B"}],group),undefined);
  assert.equal(template("26*15",group,[1]),undefined);
  assert.equal(template("26*1234",group,[1,3]),undefined);
  const row=await evaluate(task,"parallel",async(_,input)=>{
    if((input as {partition:string}).partition==="Garden") throw {status:429,code:"credit_balance_exhausted"};
    return {value:cell("Atrium","(93-7)*24-110",[1,3,5,7]),usage};
  },signal);
  assert.equal(row.report?.sections.length,1);
  assert.equal(row.usd,null);
  assert.equal(row.outcome,"error");
  assert.match(row.branchErrors![0],/credits exhausted/);
});
