import {test} from "node:test";
import assert from "node:assert/strict";
import {lunaFresh} from "../lib/luna-fresh.ts";
import {deepSplit} from "../lib/deep-split.ts";
import {divisible36} from "../lib/divisible.ts";
import {scenarios} from "../lib/evals.ts";
import {holdout} from "../lib/holdout.ts";
import {challenges,evidenceCases} from "../lib/challenges.ts";
import {scale} from "../lib/scale.ts";
import {transfer} from "../lib/transfer.ts";
import {blind} from "../lib/blind.ts";
import {unseen36} from "../lib/unseen.ts";
import {partitions} from "../lib/partitions.ts";
import {sharedCalculation} from "../lib/server/shared-calculation.ts";
import {diagnoseFormulas} from "../lib/server/eval-diagnostics.ts";

test("fresh cases are independent of earlier prompts, data and IDs",()=>{
  const all=[...scenarios,...challenges,...evidenceCases,...transfer,...holdout,...unseen36,...scale,...blind,...deepSplit,...divisible36];
  assert.equal(lunaFresh.length,36);
  for(const task of lunaFresh) {
    assert.ok(!all.some(t=>t.id===task.id || t.question===task.question || t.records.join()===task.records.join()));
    all.push(task);
    const jobs=partitions(task.question,task.records)!;
    const plan=sharedCalculation(task.question,task.records,jobs)!;
    assert.equal(plan.input.columns.length,8);
    assert.deepEqual(jobs.map(j=>j.ids),task.facts.map(f=>f.sources));
    assert.ok(task.facts.every(f=>!task.question.includes(f.label)));
    assert.equal(new Set(jobs.flatMap(j=>j.ids)).size,task.records.length);
  }
  for(const size of [2,3,4]){
    const tasks=lunaFresh.filter(s=>s.facts.length===size);
    assert.equal(tasks.length,12);
    assert.equal(tasks.filter(t=>t.facts.some(f=>f.label.endsWith("=YES")) && t.facts.some(f=>f.label.endsWith("=NO"))).length,4);
  }
});

// Re-derive the answers from the human-readable records. Use enumeration,
// event simulation and alternate algebra independently of the task builders.
test("each of the 108 answer keys agrees with a separate solution",()=>{
  const {max,min,floor,ceil}=Math;
  const count=(n:number)=>Array.from({length:n},(_,k)=>k);
  const up=(n:number,k:number)=>floor((n+k-1)/k);
  for(const task of lunaFresh)for(const fact of task.facts) {
    const [a,b,c,d,e,f,g,h]=fact.sources.flatMap(id=>task.records[id-1].match(/-?\d+/g)!.map(Number));
    let x:number|boolean;
    switch(task.id.slice(11)){
      case "solar":x=count(max(0,a+e-b-c-d)).reduce((r,k)=>r+(k<f?g:h),0);break;
      case "tiles":x=max(0,up(a*h+b*h-f-c+d-e,g));break;
      case "podcast":{const seconds=a+e+c+d-b;x=seconds>=f&&seconds<=g&&100*(c+d)/seconds<=h;break;}
      case "sleeves":x=count(e).filter(k=>k<a-b&&k<c-d&&(k+1)*g<=f&&k>=h).length;break;
      case "orchard":{let p=a-b,m=c-d; for(let n=g-h;n>0&&p>=e&&m>=f;n--){p-=e;m-=f;}x=p+m;break;}
      case "lift":x=up(g,h)*d+c+b<=a&&up(g,h)*f<=e;break;
      case "library":x=max(0,a+c+e+f+h-b-d-g);break;
      case "streak":x=a-h+[b,c-d].reduce((r,n)=>r+count(n).reduce((s,k)=>s+e+((k+1)%f===0?g:0),0),0);break;
      case "badges":x=a+b>=h+c+d&&a+b+f+g<=e+c+d;break;
      case "loop":{let pos=b+e-a-c-d;while(pos>=f+g-h)pos-=f+g-h;x=pos;break;}
      case "merchant":x=count(2000).find(n=>a+n>=b-c&&a+n+c+d>=b+e&&a+n+c+d+f>=b+e+h+g)!;break;
      case "paper":x=a>=h&&c>=h&&a*b+c*d>=(g+e-f)*(b+d);break;
      case "covers":x=a+c+f<=d*e+b&&(a-b+c)<=floor(g/h);break;
      case "paint":x=max(0,up((a*c*d+b*c*d-e)*f-g,h));break;
      case "stairs":x=up((a*(b*c+b*d+e)-e)*(100+f),100)+g+h;break;
      case "signal":x=count(200).filter(n=>n>=a+h&&n>=c+h&&n>=e+g+h&&n<b-h&&n<d-h&&n<f+g-h).length;break;
      case "tokens":x=a-b>=0&&a-b+(c-d)*(g-h)+e*(f-g)>=h;break;
      case "freight":{const diff=a+c-b-d+(e-f)*g;x=count(max(e,f)+1).find(n=>Math.abs(Math.abs(diff)-n*2*g)<=h)!;break;}
      case "ballot":x=count(a).find(n=>(n+h+max(d-f,e+f))*g>a-b-c)!;break;
      case "berths":x=count(c).reduce((n,k)=>n+(k?max(a,b)*e:d)+(k>=f?g:0),-h);break;
      case "audit":x=100*(b-d)<=(100-h)*a&&c<=floor((g-f)/e);break;
      case "facets":x=floor((a*b*c-c*d-e)*(g+f)/g)+h;break;
      case "exchange":x=max(0,floor((a+c-b-d-e*(f-g-h))/e));break;
      case "depot":x=b*a+c>=d&&a*b+c+e*b<=g*h+d+f*b;break;
      case "paving":x=max(0,d*count(a).filter(i=>(i+1)*b+i*c<=a).length+f+g+h-e);break;
      case "samples":x=a-(b+c-d)-(e-f)-g+h;break;
      case "traffic":x=a+b<=d-e+c-h&&a+b<=f-g+c-h;break;
      case "waste":{let mass=a*b-c;let total=h-a*g;while(mass>=d){mass-=d;total+=e;}x=total+mass*f;break;}
      case "ladder":x=count(1000).find(n=>(a+n)*c+b*d+g*floor(a/f)>=h+e)!;break;
      case "margin":x=(a*c+b*d-e)*(100-g)>=100*f*(a+b)&&a+b>=h;break;
      case "lenses":x=max(0,...[a*b,c*d].map(n=>n+e+up(n+e,h)+g-f));break;
      case "booking":x=max(0,count(max(b,d)).filter(t=>(a<=t&&t<b)||(c<=t&&t<d)).length-e-f+g+h);break;
      case "grader":x=[a,b,c,d].sort((u,v)=>v-u).slice(0,3).reduce((n,r)=>n+r,0)>=(h+e-min(f,g))*3;break;
      case "buffer":{let start=a;while(start<max(c,d)+e+f+g+h)start+=b;x=start;break;}
      case "waterfall":{const n=a-b+h;x=max(0,min(g,n-c-e*f,ceil(n*(100-d)/100)-e*f));break;}
      case "overnight":x=(a-b)*c<=(h-g-f*(a-b))*d*e;break;
      default:throw Error(task.id);
    }
    assert.equal(fact.label.split("=")[1],typeof x==="boolean"?(x?"YES":"NO"):String(x),task.id);
  }
});

test("failed expression diagnosis returns labels only",()=>{
  const report={title:"Example",summary:{text:"Example",references:[1]},sections:[
    {heading:"X",text:"X={{6>=4?YES:NO}}. Check.",references:[1]},
    {heading:"Y",text:"Y={{27+PRIVATE}}. Check.",references:[2]},
  ]};
  assert.deepEqual(diagnoseFormulas({report}),["Comparison in an arithmetic expression","Text or variable inside a numeric formula"]);
});
