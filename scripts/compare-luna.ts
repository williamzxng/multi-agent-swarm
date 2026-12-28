// Paired live evaluation through the app's existing local eval endpoint.
// The client never receives credentials or chooses a model.
import { writeFileSync, renameSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { lunaFinal } from "../lib/luna-final.ts";
import { lunaFresh } from "../lib/luna-fresh.ts";
import { deepSplit } from "../lib/deep-split.ts";
import { structuredPass } from "../lib/structured-audit.ts";
import type { EvaluationResult } from "../lib/server/evaluate.ts";

const fresh=process.argv.includes("--fresh");
const final=process.argv.includes("--final");
assert.ok(!(fresh && final));
const suite=final ? lunaFinal : fresh ? lunaFresh : deepSplit;
const path = final ? "eval-results/luna-final.json" : fresh ? "eval-results/luna-fresh.json" : "eval-results/luna-comparison.json";
const settings = {model:"gpt-6-luna",reasoning:"medium",maxOutput:4000,budget:final?0.099:0.295,retries:0};
const modes=["single","shared-rule","concurrent-writers"] as const;
// All six orderings, twice in every group size. Only one workflow at a time.
const ordering=[[0,1,2],[1,2,0],[2,0,1],[0,2,1],[2,1,0],[1,0,2]];
const jobs=suite.flatMap((task,i)=>ordering[Math.floor(i/3)%6].map(m=>({
  task,mode:modes[m],calls:m===2?task.facts.length:1,
})));
assert.equal(new Set(jobs.map(j=>j.task.id+"/"+j.mode)).size,108);
assert.equal(jobs.reduce((n,j)=>n+j.calls,0),180);
const files=["lib/luna-final.ts","lib/server/table-format.ts","lib/luna-fresh.ts","lib/server/eval-diagnostics.ts","scripts/compare-luna.ts","app/api/evals/route.ts","lib/deep-split.ts","lib/structured-audit.ts",
  "lib/cost.ts","lib/contracts.ts","lib/partitions.ts","lib/challenges.ts","lib/evals.ts",
  ...["pipeline","calculator","agents","structured-report","group-math","parallel-answers",
    "shared-calculation","openai","report-checks","tools/group-checks","evaluate"].map(f=>"lib/server/"+f+".ts")];
const hashes=Object.fromEntries(files.map(f=>[f,createHash("sha256").update(readFileSync(f)).digest("hex")]));
const results:EvaluationResult[]=[];
let spent=0, requests=0;
const started=new Date().toISOString();
function record(first=false) {
  const json=JSON.stringify({settings,started,hashes,requests,spent,results},null,2)+"\n";
  if(first) writeFileSync(path,json,{flag:"wx"});
  else {writeFileSync(path+".tmp",json);renameSync(path+".tmp",path);}
}

if (!process.argv.includes("--live")) {
  console.log("Dry run only:",jobs.length,"workflows, one Single baseline per question. Up to 180 model requests.");
} else {
  record(true);
  for (const {task,mode,calls} of jobs) {
    // Per call reserve 4,000 output tokens plus 24,000 input tokens at the
    // cache-write rate. Fixed text requests are well inside that allowance.
    if (spent+calls*0.005>=settings.budget) { console.log("Stopped at spend guard."); break; }
    const system=mode==="single"?"single":"parallel";
    const groupStrategy=mode==="single"?undefined:mode;
    const response=await fetch("http://127.0.0.1:3007/api/evals",{
      method:"POST",redirect:"error",headers:{"content-type":"application/json"},
      body:JSON.stringify({id:task.id,system,groupStrategy}),signal:AbortSignal.timeout(120000),
    });
    if(!response.ok) throw Error("Local evaluation HTTP "+response.status);
    const row:EvaluationResult=await response.json();
    results.push(row);
    spent+=row.usd??0;
    requests+=row.calls;
    record();
    console.log(results.length,task.id,mode,structuredPass(task,row)?"pass":row.outcome==="error"?"error":"miss",row.ms,spent.toFixed(6));
    assert.equal(row.id,task.id);
    assert.equal(row.system,system);
    assert.equal(row.model,settings.model);
    assert.equal(row.retries,0);
    assert.equal(row.groupStrategy,groupStrategy);
    if(!row.usd || !row.tokens || row.calls!==calls || row.usd>calls*0.005) {
      console.log("Stopped on usage check.",row.issues,row.branchErrors);
      break;
    }
  }
}
