// A single live pass through the same server as the chat. No API key here.
// Keep a separate receipt after each question. Never resubmit a recorded row.
import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { divisibleSchedule } from "../lib/divisible.ts";
import { measure, verified } from "../lib/divisible-metrics.ts";
import type { EvaluationResult } from "../lib/server/evaluate.ts";
import { partitions } from "../lib/partitions.ts";
import { chooseRoute } from "../lib/routing.ts";

const path="eval-results/divisible-luna-writers.json";
const limit=0.25;
const rows: EvaluationResult[]=existsSync(path)?JSON.parse(readFileSync(path,"utf8")).results:[];
const jobs=divisibleSchedule().filter(({scenario,system})=>
  system==="parallel" || (system==="auto" && chooseRoute(scenario.question,scenario.records).mode==="parallel"));
const live=process.argv.includes("--live");
if (jobs.length!==36 || new Set(jobs.map(j=>j.scenario.id)).size!==36) throw Error("Unexpected suite.");
if (!live) console.log("Offline preview only. Add --live to start the paid run.");
for(const {scenario,system} of jobs) {
  const count=partitions(scenario.question,scenario.records)?.length;
  if (!count) throw Error("Expected independent groups.");
  if (!live || rows.some(r=>r.id===scenario.id)) continue;
  const cost=measure(rows).cost;
  // Reserve 1 cent per branch before dispatch. At the project's prices
  // this covers 4,000 Luna output tokens and the bounded input per call.
  if (cost.missing || (cost.usd??0)+count*0.01>limit) {
    console.log("Paused for unknown usage or the estimated spend guard."); break;
  }
  const response=await fetch("http://127.0.0.1:3007/api/evals",{
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({id:scenario.id,system}), signal:AbortSignal.timeout(120000),
  });
  if (!response.ok) throw Error("Server returned "+response.status);
  const row:EvaluationResult=await response.json();
  rows.push(row);
  writeFileSync(path+".tmp",JSON.stringify({results:rows},null,2)+"\n");
  renameSync(path+".tmp",path);
  console.log(rows.length,scenario.id,verified(row)?"pass":"miss",row.ms,measure(rows).cost.usd?.toFixed(5),row.branchErrors??"",row.recoveries?.length??0);
  if (row.usd==null || row.calls!==count || row.retries || row.model!=="gpt-6-luna" ||
      (row.decision?.mode??row.system)!=="parallel") break;
}
console.log("Recorded",rows.length,"passed",measure(rows).correct,"estimated USD",measure(rows).cost.usd);
