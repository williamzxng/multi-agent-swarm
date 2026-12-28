import test from "node:test";
import assert from "node:assert/strict";
import OpenAI from "openai";
import { deepSplit } from "../lib/deep-split.ts";
import { partitions } from "../lib/partitions.ts";
import { structuredPass } from "../lib/structured-audit.ts";
import { estimate, usageRows } from "../lib/cost.ts";
import { handoffs } from "../lib/trace.ts";
import { type RunEvent } from "../lib/contracts.ts";
import { evaluate } from "../lib/server/evaluate.ts";
import { writer } from "../lib/server/agents.ts";
import { openAITransport } from "../lib/server/openai.ts";
import { runPipeline } from "../lib/server/pipeline.ts";
import { answerFormat } from "../lib/server/parallel-answers.ts";
import { sharedCalculation } from "../lib/server/shared-calculation.ts";
import { grounded, groupMath } from "../lib/server/group-math.ts";

const signal=new AbortController().signal;
const sample=deepSplit[0];
const usage={input:100,output:50,cached:10,cacheWrite:20};

// These are mocked Analyst outputs, NOT live model scores. Keep formulas
// strictly in tests. The runtime gets only the task and supplied records.
const formulas:Record<string,string>={
  dailies:"ceil((A-B+C)/(D-E))*F+G+H",
  freelance:"floor(((A-B)*C+D*E)*(100-F)/100)+G-H",
  storage:"ceil(max(0,(A-B)*C+D*E+F-G)/H)",
  shifts:"((A-B)*(C-D-E)+F>=G*H)?YES:NO",
  concession:"(A-B)*(C-G)-min(E,ceil((A-B)*C*D/100))+F-H",
  spares:"min(floor((A-B-C)/D),floor((E-F+G)/H))",
  stream:"((A-B)*C<=D-E)&&(F+G<=H)?YES:NO",
  tariff:"min(E,A+B-C-D)*F+max(0,A+B-C-D-E)*G+H",
  train:"A+B+C-D+E+F+G<=H?YES:NO",
  grant:"min(floor((A-B+C-D)*E/100),F)-G+H",
  filling:"floor((floor(((A+B)*1000-C-D)/E)-F-G)/H)",
  exhibits:"(A-C-E+F>=G&&B-D+E>=H)?YES:NO",
  retention:"(100*(C-D-E+F)>=(A-B)*G)&&(C-D-E+F>=H)?YES:NO",
  relay:"max(0,ceil((A-B+C-D)/(floor(E/F)-G))-H)",
  fund:"floor((A-B-ceil((A-B)*C/100)-D+E+F-G)/H)",
  grades:"min(H,floor((A+B+C+D+E-min(A,B,C,D,E)-max(A,B,C,D,E))/3+F-G))",
  credits:"max(0,ceil(max(0,(A-B)*C-D*60)/E)*F+G-H)",
  hold:"A-B-C+D-E>=F-G+H?YES:NO",
  reels:"floor((A*(B-C)-(A-1)*D+E+F-G)/H)",
  airtime:"A*60-B-C>=(D-E+H)*F+(D-E+H-1)*G?YES:NO",
  preorder:"max(0,A-B-C-floor((D+E-F-G)/H))",
  triage:"ceil(100*(D+E-F-G-H)/(A-B-C))",
  offset:"100*(A+B-min(C+D-E,F))<=G*H?YES:NO",
  batch:"ceil((A-B)/C)*(D+E)+F+floor(ceil((A-B)/C)/G)*H",
  print:"ceil(((A-B+C)*(D+1)-E+F)/(G-H))",
  supply:"floor((A-B-C+D)/(E+F-G-H))",
  rooms:"((E-F-G<=A+B-C-D)&&(E-F-G>=H))?YES:NO",
  cutting:"floor(((A-B)*floor((C-D)/(E+F))+G)/H)",
  market:"A-B-max(ceil((A-B-C)*D/100),E)+F-G+H",
  queue:"ceil((A-B+C)/(D-E))*F+G<=H?YES:NO",
  catering:"ceil(((A-B+C)*D+E-F)/(G-H))",
  lag:"floor(min(H,mean(A,B)-min(F,max(0,C-D)*E)+G))",
  inventory:"F-(A-B+C)*D>=H&&G-(A-B+C)*E>=H?YES:NO",
  routing:"ceil((A+B-C-D)/E)*F+G-H",
  won:"A*C+B*D-E*F>=G&&E<=H?YES:NO",
  quota:"min(A-B+C-D,E)*F+max(0,A-B+C-D-E)*G+H",
};

function mockResponse(text:string) {
  return Response.json({object:"response",status:"completed",
    output:[{type:"message",role:"assistant",content:[{type:"output_text",text}]}],
    usage:{input_tokens:100,output_tokens:50,input_tokens_details:{cached_tokens:10,cache_write_tokens:20}}});
}

test("the SDK requests one rule for matching tables and evaluates all 108 groups with local citations",async()=>{
  const failures:string[]=[];
  let calls=0;
  for(const task of deepSplit){
    const requests:Request[]=[];
    const expression=formulas[task.id.slice(5)];
    const client=new OpenAI({apiKey:"offline",fetch:async (url,init)=>{
      requests.push(new Request(url,init));
      return mockResponse(JSON.stringify({expression,method:"Apply the agreed calculation."}));
    }});
    const row=await evaluate(task,"parallel",openAITransport(client,undefined,0),signal,true);
    assert.equal(row.groupStrategy,"shared-rule",task.id);
    assert.equal(requests.length,1);
    assert.equal(row.calls,1);
    assert.equal(row.usd,estimate(writer.model,usage));
    const req=await requests[0].json();
    assert.equal(req.model,writer.model);
    if (req.model==="gpt-6-luna") assert.equal(req.reasoning.effort,"medium");
    assert.equal(req.max_output_tokens,4000);
    assert.equal(req.store,false);
    assert.deepEqual(req.tools,[]);
    assert.equal(req.text.format.name,"analyst");
    const plan=JSON.parse(req.input[0].content);
    assert.equal(plan.columns.length,8);
    assert.ok(!plan.findings && !plan.sources && !plan.records && !plan.facts);
    assert.deepEqual(plan.columns.map((c:{symbol:string})=>c.symbol),[..."ABCDEFGH"]);
    if(!structuredPass(task,row)) failures.push(task.id+" "+[...row.issues,...(row.branchErrors??[])].join(" "));
    else for(const [i,section] of row.report!.sections.entries()) assert.deepEqual(section.references,task.facts[i].sources);
    calls+=requests.length;
  }
  assert.deepEqual(failures,[]);
  assert.equal(calls,36);
});

test("constants and uncited variables fail closed, with no retries or raw error text", async()=>{
  for (const [expression,issue] of [
    ["A+438",/outside the supplied/],["A+Z",/uncited variable/],
    ["process.exit(A)",/uncited variable/],["UNKNOWN",/single calculation/],
    ["A=42",/invalid expression/],["42",/must use/],
  ] as const) {
    const row=await evaluate(sample,"parallel",async()=>({value:{expression,method:"Check."},usage}),signal);
    assert.equal(row.calls,1);
    assert.equal(row.outcome,"error");
    assert.match(row.issues[0],issue);
    assert.equal(row.report,undefined);
  }
  for(const [text,diagnostic] of [["PRIVATE{",/valid JSON/],['{"expression":"PRIVATE"}',/schema validation/]] as const){
    const client=new OpenAI({apiKey:"offline",fetch:async()=>mockResponse(text)});
    const row=await evaluate(sample,"parallel",openAITransport(client,undefined,0),signal);
    assert.match(row.issues[0],diagnostic);
    assert.doesNotMatch(row.issues[0],/PRIVATE/);
    assert.equal(row.tokens,150);
  }
});

test("the grouped parser accepts nested comparisons, rejects mismatched parentheses and preserves citation checks",()=>{
  const findings=["[Blue] X 6.","[Blue] Y 2.","[Blue] Minimum 3."].map((quote,i)=>({id:i+1,quote}));
  const parse=(formulaOrCategory:string,references=[1,2,3])=>answerFormat("Blue",findings).render({
    results:{Blue:{formulaOrCategory,references,method:"Check both limits."}},
  }).sections[0].text;
  assert.match(parse("((A/B>=C)&&(B<C))?YES:NO"),/Blue=YES/);
  assert.match(parse("(A/B>C)?YES:NO"),/Blue=NO/);
  assert.throws(()=>parse("(A/B>=C?YES:NO"),/Unclosed/);
  assert.throws(()=>parse("(A/B>C)&&(B<C)?YES:NO",[1,2]),/uncited/);
  assert.throws(()=>parse("(A/B<C)&&(B+999>C)?YES:NO"),/Unsupported/);
  const jury=deepSplit.find(t=>t.id==="deep-grades")!;
  const refs=jury.facts[0].sources;
  const math=groupMath(refs.map(id=>({id,quote:jury.records[id-1]})),jury.question)!;
  const sum="(71+88+75+84+90-min(71,88,75,84,90)-max(71,88,75,84,90))";
  assert.ok(grounded(sum+"/3",math,refs));
  assert.ok(!grounded(sum+"/4",math,refs));
  assert.ok(!grounded(sum+"+3",math,refs));
  assert.ok(!grounded(sum+"/3",math,refs.slice(1)));
});

test("heterogeneous, positional and group-specific work still uses separate Writers",()=>{
  const q="Calculate the total for each site. Fields: North, South.";
  const records=["[North] Stock 41. Loss 7.","[South] Stock 23. Loss 3."];
  const jobs=partitions(q,records)!;
  assert.ok(sharedCalculation(q,records,jobs));
  assert.equal(sharedCalculation(q+" North has double losses.",records,jobs),undefined);
  assert.equal(sharedCalculation(q+" Skip losses in the first group.",records,jobs),undefined);
  assert.equal(sharedCalculation(q,[records[0],"[South] Loss 7. Stock 10."],jobs),undefined);
});

test("one invalid local divisor preserves the correct section and labels all local steps as free",async()=>{
  const records=["[West] Units 60. Size 5.","[East] Units 48. Size 0."];
  const events:RunEvent[]=[];
  await runPipeline({question:"For each region calculate the number of packs. Fields: West, East.",records,mode:"auto"},{
    generate:async()=>({value:{expression:"ceil(A/B)",method:"Round packs up."},usage}),
    emit:event=>events.push(event),signal,
  });
  const last=events.at(-1);
  assert.ok(last?.type==="report");
  assert.match(last.report.sections[0].text,/West=12/);
  assert.deepEqual(last.report.sections[0].references,[1]);
  assert.equal(last.report.sections.length,1);
  assert.equal(events.filter(e=>e.type==="branch-error").length,1);
  assert.deepEqual(handoffs(events,"parallel").map(l=>l.to),["Calculate 1","Calculate 2"]);
  assert.deepEqual(usageRows(events).map(r=>r.cost),[estimate(writer.model,usage),0,0]);
});

test("Luna rates include cache reads, writes and output",()=>{
  assert.ok(Math.abs(estimate("gpt-6-luna",usage)!-0.0000346)<1e-12);
  assert.equal(estimate("gpt-6-luna",{input:100,cached:105,output:0}),undefined);
});

test("concurrent Writers handle the same 108 isolated groups with supplied expressions",async()=>{
  // Exercise the actual SDK formatter and merge, with a mock replacing only
  // the network. Request order can differ from completion order.
  const failures:string[]=[];
  let calls=0;
  for (const task of deepSplit) {
    const expression=formulas[task.id.slice(5)];
    const requests:Request[]=[];
    const client=new OpenAI({apiKey:"offline",fetch:async(url,init)=>{
      const request=new Request(url,init);
      requests.push(request.clone());
      const req=await request.json();
      const data=JSON.parse(req.input[0].content);
      return mockResponse(JSON.stringify({results:{[data.rows[0].field]:{
        expression,method:"Use only the assigned quantities."
      }}}));
    }});
    const row=await evaluate(task,"parallel",openAITransport(client,undefined,0),signal,true,true);
    assert.equal(row.groupStrategy,"concurrent-writers");
    assert.equal(requests.length,task.facts.length);
    for(const request of requests) {
      const req=await request.json();
      const data=JSON.parse(req.input[0].content);
      assert.equal(data.rows.length,1);
      const expected=task.facts.find(f=>f.label.startsWith(data.rows[0].field+"="))!;
      const values=expected.sources.flatMap(id=>task.records[id-1].match(/-?\d+(?:\.\d+)?/g)!.map(Number));
      assert.deepEqual(Object.values(data.rows[0].values),values);
      assert.ok(!data.findings && !data.sources && !data.records);
      if (req.model==="gpt-6-luna") assert.equal(req.reasoning.effort,"medium");
    }
    if(!structuredPass(task,row)) failures.push(task.id+" "+[...row.issues,...(row.branchErrors??[])].join(" "));
    calls+=requests.length;
  }
  assert.equal(calls,108);
  assert.deepEqual(failures,[]);
});

test("invalid comparison is diagnosed at the formatter without discarding valid siblings or usage",async()=>{
  const task=deepSplit.find(t=>t.id==="deep-shifts")!;
  const client=new OpenAI({apiKey:"offline",fetch:async(url,init)=>{
    const request=await new Request(url,init).json();
    const partition=JSON.parse(request.input[0].content).rows[0].field;
    const expression=partition==="Myrtle" ? formulas.shifts : "((A+B>C)?YES:NO";
    return mockResponse(JSON.stringify({results:{[partition]:{expression,
      method:"Compare capacity."}}}));
  }});
  const row=await evaluate(task,"parallel",openAITransport(client,undefined,0),signal,true,true);
  assert.equal(row.calls,2);
  assert.equal(row.tokens,300);
  assert.equal(row.outcome,"error");
  assert.match(row.branchErrors![0],/parentheses/);
  assert.deepEqual(row.report?.sections.map(r=>r.heading),["Myrtle"]);
});

test("Single cannot cite every group in every field to pass the citation test",async()=>{
  const sections=sample.facts.map(f=>({heading:f.label.split("=")[0],
    text:f.label+". Example.",references:sample.records.map((_,i)=>i+1)}));
  const result=await evaluate(sample,"single",async()=>({value:{report:{
    title:"Grouped",summary:{text:"Example.",references:[1]},sections}},usage}),signal);
  assert.equal(result.outcome,"error");
  assert.match(result.issues[0],/citation/);
});
