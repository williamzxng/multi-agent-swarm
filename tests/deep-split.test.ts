import {test} from "node:test";
import assert from "node:assert/strict";
import {deepSplit} from "../lib/deep-split.ts";
import {partitions} from "../lib/partitions.ts";
import {requestSchema} from "../lib/contracts.ts";
import {scenarios} from "../lib/evals.ts";
import {divisible36} from "../lib/divisible.ts";
import {scale} from "../lib/scale.ts";
import {unseen36} from "../lib/unseen.ts";
import {challenges,evidenceCases} from "../lib/challenges.ts";
import {holdout} from "../lib/holdout.ts";
import {transfer} from "../lib/transfer.ts";
import {blind} from "../lib/blind.ts";
import {checkGroup} from "../lib/server/tools/group-checks.ts";
import {groupMath} from "../lib/server/group-math.ts";

test("36 new paired tasks divide into independent, exhaustive groups",()=>{
  const old=[...scenarios,...divisible36,...scale,...unseen36,...challenges,...evidenceCases,...holdout,...transfer,...blind];
  assert.equal(new Set(deepSplit.map(s=>s.id)).size,36);
  assert.equal(new Set(deepSplit.map(s=>s.question)).size,36);
  assert.equal(new Set(deepSplit.map(s=>s.records.join())).size,36);
  for (const n of [2,3,4]){
    const set=deepSplit.filter(s=>s.facts.length===n);
    assert.equal(set.length,12);
    assert.equal(set.filter(s=>s.facts.every(f=>/=(YES|NO)$/.test(f.label))).length,4);
  }
  for(const {id,question,records,facts} of deepSplit){
    assert.ok(!old.some(s=>s.id===id||s.question===question||s.records.join()===records.join()));
    for(const mode of ["single","parallel"]) requestSchema.parse({question,records,mode});
    const jobs=partitions(question,records)!;
    assert.deepEqual(jobs,facts.map(f=>({field:f.label.split("=")[0],ids:f.sources})));
    assert.deepEqual(jobs.flatMap(g=>g.ids).sort((a,b)=>a-b),records.map((_,i)=>i+1));
    for (const job of jobs){
      const inputs=job.ids.map(id=>({id,quote:records[id-1]}));
      assert.ok(inputs.every(f=>f.quote.startsWith("["+job.field+"]")));
      assert.equal(groupMath(inputs,question)?.inputs.length,8,id);
      assert.equal(checkGroup(question,inputs),undefined);
    }
    assert.ok(facts.every(f=>!question.includes(f.label)&&f.pattern.test(f.label)));
  }
});

// A second calculation on the interleaved record text, independent of the
// fixture constructors. Write the rule in an equivalent form where possible.
test("recompute all 108 expected values from each partition",()=>{
  const up=(n:number,d:number)=>Math.floor((n+d-1)/d);
  const down=(n:number,d:number)=>Math.trunc(n/d);
  for(const task of deepSplit){
    for(const [i,job] of partitions(task.question,task.records)!.entries()){
      const nums=job.ids.flatMap(id=>task.records[id-1].match(/\d+/g)!.map(Number));
      const [a,b,c,d,e,f,g,h]=nums;
      let expected:number|boolean;
      switch(task.id.slice(5)){
        case "dailies":expected=g+h+f*up(a+c-b,d-e);break;
        case "freelance":expected=g-h+down((a*c-b*c+d*e)*(100-f),100);break;
        case "storage":expected=Math.max(0,up(a*c+d*e+f-b*c-g,h));break;
        case "shifts":expected=(a-b)*(c-d-e)>=g*h-f;break;
        case "concession":expected=f-h+(a-b)*(c-g)-Math.min(up((a-b)*c*d,100),e);break;
        case "spares":expected=down(Math.min((a-b-c)/d,(e+g-f)/h),1);break;
        case "stream":expected=c*a+e<=d+b*c && h-f>=g;break;
        case "tariff":{const used=a+b-c-d; expected=h+used*f+Math.max(0,used-e)*(g-f);break;}
        case "train":expected=h-a>=b+c+e+f+g-d;break;
        case "grant":expected=h-g+Math.min(f,down((a+c-b-d)*e,100));break;
        case "filling":expected=down((a+b)*1000-c-d-(f+g)*e,e*h);break;
        case "exhibits":expected=a+f>=g+c+e&&b+e>=h+d;break;
        case "retention":expected=c+f-d-e>=Math.max(up((a-b)*g,100),h);break;
        case "relay":expected=Math.max(0,up(a+c-b-d,down(e,f)-g)-h);break;
        case "fund":expected=down(a-b-up((a-b)*c,100)+e+f-d-g,h);break;
        case "grades":expected=Math.min(h,f-g+down(a+b+c+d+e-Math.max(a,b,c,d,e)-Math.min(a,b,c,d,e),3));break;
        case "credits":expected=Math.max(0,g-h+Math.max(0,up(a*c-b*c-d*60,e))*f);break;
        case "hold":expected=a+d+g>=b+c+e+f+h;break;
        case "reels":expected=down(a*(b-c-d)+d+e+f-g,h);break;
        case "airtime":expected=a*60+g>=b+c+(f+g)*(d+h-e);break;
        case "preorder":expected=Math.max(0,a-b-c-down(d+e-f-g,h));break;
        case "triage":expected=up((d+e-f-g-h)*100,a-b-c);break;
        case "offset":expected=Math.max(a+b-f,a+b-c-d+e)<=down(g*h,100);break;
        case "batch":{const rounds=up(a-b,c); expected=f+rounds*d+rounds*e+h*down(rounds,g);break;}
        case "print":expected=up((a+c-b)*d+(a+c-b)+f-e,g-h);break;
        case "supply":expected=down(a+d-b-c,e+f-g-h);break;
        case "rooms":expected=e>=h+f+g && e+c+d<=a+b+f+g;break;
        case "cutting":expected=down(g+(a-b)*down(c-d,e+f),h);break;
        case "market":expected=a+f+h-b-g-Math.max(e,up((a-b-c)*d,100));break;
        case "queue":expected=down(h-g,f)*(d-e)>=a-b+c;break;
        case "catering":expected=up((a-b+c)*d-(f-e),g-h);break;
        case "lag":expected=Math.min(h,g+down(a+b,2)-Math.min(f,Math.max(0,c*e-d*e)));break;
        case "inventory":expected=Math.min(down(f-h,d),down(g-h,e))>=a-b+c;break;
        case "routing":expected=g-h+up(a+b-c-d,e)*f;break;
        case "won":expected=a*c+b*d>=g+f*e && h>=e;break;
        case "quota":{const n=a+c-b-d;expected=h+g*n+(f-g)*Math.min(n,e);break;}
        default:throw Error(task.id);
      }
      const value=typeof expected==="number"?String(expected):expected?"YES":"NO";
      assert.equal(task.facts[i].label,job.field+"="+value,task.id);
    }
  }
});

test("the saved 72 attempts match the frozen cases, with real overlap, no retries and full usage under 30 cents",async()=>{
  const {matchPairs}=await import("../lib/deep-split-results.ts");
  const {readFileSync}=await import("node:fs");
  const {structuredPass}=await import("../lib/structured-audit.ts");
  const {gradeAnswer}=await import("../lib/evals.ts");
  const log=JSON.parse(readFileSync("eval-results/deep-split.json","utf8"));
  assert.equal(log.results.length,72);
  assert.equal(log.requests,144);
  const pairs=matchPairs(log.results);
  let usd=0;
  for (const [i,p] of pairs.entries()){
    assert.equal(log.results[i*2].system,i%2?"parallel":"single");
    for(const mode of ["single","parallel"] as const){
      const {row,pass}=p[mode];
      assert.equal(row.model,"gpt-5.4-mini");
      assert.equal(row.retries,0);
      assert.ok(row.usd!==null && row.usd>0 && row.tokens);
      usd+=row.usd;
      assert.equal(row.calls,mode==="single"?1:p.task.facts.length);
      assert.equal(pass,structuredPass(p.task,row));
      if(row.outcome==="report")assert.deepEqual(row.issues,gradeAnswer(p.task,row.report));
      else assert.equal(pass,false);
      const timings=row.timings!;
      assert.equal(timings.length,row.calls);
      assert.ok(timings.every(t=>t.endMs<=row.ms&&t.startMs>=0));
      assert.ok(Math.max(...timings.map(t=>t.startMs))<Math.min(...timings.map(t=>t.endMs)));
    }
  }
  assert.ok(Math.abs(log.spent-usd)<1e-8 && usd<0.30);
});
