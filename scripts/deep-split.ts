// One paid attempt per (case, mode). No changes to the app's chat settings.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import OpenAI from "openai";
import { deepSplit } from "../lib/deep-split.ts";
import { partitions } from "../lib/partitions.ts";
import { evaluate, type EvaluationResult } from "../lib/server/evaluate.ts";
import { openAITransport } from "../lib/server/openai.ts";
import { writer } from "../lib/server/agents.ts";
import { structuredPass } from "../lib/structured-audit.ts";
import { estimate } from "../lib/cost.ts";

// Keep the original benchmark immutable. The optional --writers control
// bypasses shared calculation to isolate actual concurrent model latency.
const writers = process.argv.includes("--writers");
const base = "eval-results/deep-split-luna-" + (writers ? "writers" : "adaptive");
const receipt = base + ".json";
const lock = base + ".sha256";
const live = process.argv.includes("--live");
const model = "gpt-6-luna";
const budget = 0.295;
// Maximum per input token, including possible cache writes.
const price = (input:number, output:number)=>estimate(model,{input,output,cacheWrite:input})!;
const runs:EvaluationResult[]=[];
assert.equal(writer.model,model);
assert.equal(deepSplit.length,36);
assert.equal(new Set(deepSplit.map(s=>s.id)).size,36);
const key=live ? process.env.OPENAI_API_KEY?.trim() : "dry-run";
if (!key) throw Error("Server key missing.");

// Use the actual chat model settings. Do not rewrite request bodies.
// Alternate which mode goes first. No overlap between workflows.
const jobs=deepSplit.flatMap((s,i)=>{
  const width=partitions(s.question,s.records)?.length;
  assert.ok(width && width===s.facts.length);
  const order = ["single","parallel"] as const;
  return (i%2 ? [...order].reverse() : order).map(system=>({s,system,width}));
});

type Limits={fingerprint:string; max:number; bytes:number; tokens:number};
const plan:Limits[][]=[];
const fileList=["lib/deep-split.ts","scripts/deep-split.ts","lib/partitions.ts","lib/evals.ts",
  "lib/challenges.ts","lib/structured-audit.ts","lib/cost.ts","lib/contracts.ts","lib/data.ts",
  "lib/server/agents.ts","lib/server/shared-calculation.ts","lib/server/parallel-answers.ts","lib/server/group-math.ts",
  "lib/server/tools/group-checks.ts","lib/server/calculator.ts","lib/server/structured-report.ts",
  "lib/server/report-checks.ts","lib/server/openai.ts","lib/server/pipeline.ts","lib/server/evaluate.ts"];
const hash=(text:string)=>createHash("sha256").update(text).digest("hex");
const manifest=fileList.map(f=>hash(readFileSync(f,"utf8"))+"  "+f+"\n").join("");
if(live) {
  assert.equal(readFileSync(lock,"utf8"),manifest);
  assert.ok(!existsSync(receipt),"A receipt already exists. Never replay paid attempts.");
}
// An optional local tokenizer can refine the dry estimate. The live reservation
// uses the whole request byte length, not the tokenizer estimate.
const tokenizerPath=process.env.SPLIT_TOKENIZER;
const tokens:((s:string)=>number)|undefined=tokenizerPath ? (await import(tokenizerPath)).countTokens : undefined;
const responseStub=()=>Response.json({object:"response",status:"completed",output:[]});
let spent=0, requests=0;
const settings={model,forceConcurrentWriters:writers,reasoning:"medium",maxOutput:4000,retries:0,budget,sourceHash:hash(manifest)};
function save(first=false){
  const json=JSON.stringify({settings,requests,spent,results:runs},null,2)+"\n";
  if(first) writeFileSync(receipt,json,{flag:"wx"});
  else { writeFileSync(receipt+".tmp",json);renameSync(receipt+".tmp",receipt); }
}

async function execute(index:number,paid:boolean){
  const {s,system,width}=jobs[index];
  const calls:Limits[]=[];
  let retries=0;
  const client=new OpenAI({apiKey:key,maxRetries:0,timeout:40000,fetch:async (url,init)=>{
    const req=JSON.parse(String(init?.body));
    assert.equal(req.model,model);
    assert.equal(req.store,false);
    assert.deepEqual(req.tools,[]);
    assert.equal(req.reasoning?.effort,settings.reasoning);
    assert.equal(req.max_output_tokens,settings.maxOutput);
    const max=req.max_output_tokens;
    const body=String(init?.body);
    const limits={max,fingerprint:hash(body),bytes:Buffer.byteLength(body),
      tokens:tokens?.(JSON.stringify(req.input)+req.instructions+JSON.stringify(req.text))??0};
    if(paid) assert.equal(limits.fingerprint,plan[index][calls.length].fingerprint);
    calls.push(limits);
    if(!paid) return responseStub();
    requests++;
    assert.ok(requests<=(writers?144:72));
    return fetch(url,{...init,body,redirect:"error"});
  }});
  const generate=openAITransport(client,()=>{retries++},0);
  const row=await evaluate(s,system,generate,AbortSignal.timeout(60000),true,writers);
  assert.equal(retries,0);
  if(!paid){
    if (system==="parallel") assert.equal(row.groupStrategy,writers?"concurrent-writers":"shared-rule");
    assert.equal(calls.length,system==="single" || !writers ? 1 : width);
    plan.push(calls);
  } else {
    runs.push({...row,retries});
    spent+=row.usd??0;
    save();
    console.log(runs.length,s.id,system,structuredPass(s,row)?"pass":"miss",row.ms,spent.toFixed(6));
    if(row.usd===null||row.tokens===null||row.calls!==plan[index].length||calls.length!==row.calls)
      throw Error("Missing usage or unexpected calls. Stopping without a retry.");
  }
}
for(const [i] of jobs.entries()) await execute(i,false);
const calls=plan.flat();
assert.equal(calls.length,writers ? 144 : 72);
console.log("Offline plan",model,writers?"concurrent Writers":"shared rules",calls.length,"calls. Max output",calls.reduce((a,b)=>a+b.max,0));
console.log("Conservative reservation (USD)",calls.reduce((a,b)=>a+price(b.bytes+512,b.max),0).toFixed(5));
if(tokens)console.log("Input token estimate",calls.reduce((a,b)=>a+b.tokens,0),
  "USD including 128 extra input tokens per call and maximum output",calls.reduce((a,b)=>a+price(b.tokens+128,b.max),0));
if(process.argv.includes("--freeze")&&!live)writeFileSync(lock,manifest,{flag:"wx"});
if(live){
  save(true);
  for(const [i,group] of plan.entries()){
    // Reserve for all branches simultaneously. One byte per token is a
    // conservative bound for these fixed text requests, plus framing slack.
    const reserve=group.reduce((a,b)=>a+price(b.bytes+512,b.max),0);
    if(spent+reserve>=budget) throw Error("Stopped before reaching the spending cap.");
    await execute(i,true);
  }
}
