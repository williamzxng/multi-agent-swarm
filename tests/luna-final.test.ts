import assert from "node:assert/strict";
import test from "node:test";
import OpenAI from "openai";
import { lunaFinal } from "../lib/luna-final.ts";
import { lunaFresh } from "../lib/luna-fresh.ts";
import { deepSplit } from "../lib/deep-split.ts";
import { divisible36 } from "../lib/divisible.ts";
import { unseen36 } from "../lib/unseen.ts";
import { holdout } from "../lib/holdout.ts";
import { transfer } from "../lib/transfer.ts";
import { scale } from "../lib/scale.ts";
import { blind } from "../lib/blind.ts";
import { challenges, evidenceCases } from "../lib/challenges.ts";
import { scenarios } from "../lib/evals.ts";
import { structuredPass } from "../lib/structured-audit.ts";
import { evaluate } from "../lib/server/evaluate.ts";
import { openAITransport } from "../lib/server/openai.ts";
import { calculationInstructions } from "../lib/server/shared-calculation.ts";
import { requestSchema } from "../lib/contracts.ts";

// Offline second solutions for checking the answer keys and wire formats.
// These never enter the application bundle, live requests or live scoring.
const checks:Record<string,string>={
  seats:"min(G-H,C*(A*B-D)+F-E)",
  kiln:"ceil((A-B)/D/C)*(E+F+G)+H-G",
  cloud:"floor((A-B)*C/100)>=E+D && (floor((A-B)*C/100)-D)*G<=H-F?YES:NO",
  drift:"abs(E-A-B*(C-D))<=F && C-D+H<=G?YES:NO",
  pallet:"(A-B)*(D*C-(D-E)*floor(C/H))-G-F",
  transfers:"max(C,A+B+D+E-F,A+B-G*H)",
  coupons:"A*B+C*D-E+H-min(G,floor(F*(A*B+C*D-E)/100))",
  race:"max(A,B,C)<=G && A+B+C+D*E<=F+H?YES:NO",
  portrait:"ceil((H+G)/floor((A+F-C-C)/(D+F))/floor((B+F-C-C)/(E+F)))",
  repair:"max(0,C+H-G+A*B-min(F,floor(E*max(A*B-D,0)/100)))",
  roll:"mod(F,D+E)+mod(H,D+E)+A*mod(B-G-C,E+D)",
  museum:"A+B+C+D-min(A,B,C,D)-max(A,B,C,D)>=2*(F-E)&&A+B+C+D-min(A,B,C,D)-max(A,B,C,D)<=2*(G-E)&&max(A,B,C,D)-min(A,B,C,D)<=H?YES:NO",
  vault:"C-D-E+F+G<=A-B&&100*(C-D-E+F+G)<=(100-H)*(A-B)?YES:NO",
  rotor:"mod(A+B*D-C*D-E*F+G,H)",
  hang:"min(floor((A+D-B-B)/(C+D)),floor((E-F)/(G+H)))",
  pond:"ceil(max(0,D+C-A-B)/(H*(F+E-G)))",
  ramps:"A*100<=E*(B-C-D)&&F>=G+G+H?YES:NO",
  pools:"mod(floor(((A-B)*C+D-E)*(100-F)/100),G*H)",
  cable:"H*ceil(max(0,(A+D+D+B+D+D)*C+E-F+G)/H)",
  puzzles:"A+B-D+C-E-(F+G+H)*floor(min(A/F,(B-D)/G,(C-E)/H))",
  runway:"B-A-C>=(D-E-1)*F&&D-E<=floor(H/G)?YES:NO",
  index:"ceil((C-D)/E)+ceil((A-B)/E)<=F&&G<=H-F?YES:NO",
  battery:"H+G*ceil(F/24)+E*ceil(max(B-A-C,0)/D)",
  election:"max(0,ceil(H*(C-D+F+G)/(100-H))-(A-B+E))",
  stages:"A*max(H,C-D-B)+max(E*H,E*F+E*G)",
  coating:"E>=A*(B*C-D)*2&&A<=F*floor(H/G)?YES:NO",
  garden:"floor((A-B)*(1+floor((C-D-E)/F))*(100-G)/100)-H",
  desktop:"floor((A+H-C-D)/(H+F))*floor((B+H-E)/(H+G))",
  queueing:"A-B+C*E<=F+D*E&&A-B+C*E<=G*H+D*E?YES:NO",
  tileset:"max(G-H+B*D*ceil(A*C/D)*(E-F),0)",
  rink:"floor((B-A-C-D+F)/(G*(E+F)+H))*G+min(G,floor(mod(B-A-C-D+F,G*(E+F)+H)/(E+F)))",
  rental:"min(H,G+max(0,A-B-C)*F+min(D,max(0,A-B-C))*(E-F))",
  concert:"max(A-C-E+F,B-D+E)-min(A-C-E+F,B-D+E)<=G&&A-C-E+F>=H&&B-D+E>=H?YES:NO",
  lamps:"A+C<=H&&A*B+C*D<=F-E-G?YES:NO",
  shares:"ceil(max(0,E+C*D+A*H-F-G)/(A-B))",
  refill:"ceil(max(0,(A-B)*(C-D)-E)/(G-H)/F)",
};

test("36 new questions have fresh prompts, data, balanced workloads and nontrivial decisions",()=>{
  const earlier=[...scenarios,...challenges,...evidenceCases,...transfer,...holdout,...unseen36,...scale,...blind,...deepSplit,...divisible36,...lunaFresh];
  assert.equal(lunaFinal.length,36);
  for(const task of lunaFinal) {
    requestSchema.parse({question:task.question,records:task.records,mode:"single"});
    assert.ok(!earlier.some(s=>s.id===task.id||s.question===task.question||s.records.join()===task.records.join()));
    earlier.push(task);
  }
  for(const n of [2,3,4]){
    const subset=lunaFinal.filter(t=>t.facts.length===n);
    assert.equal(subset.length,12);
    assert.equal(subset.filter(t=>["=YES","=NO"].every(v=>t.facts.some(f=>f.label.endsWith(v)))).length,4);
  }
});

const paths=["single","shared-rule","concurrent-writers"] as const;
async function simulated(task:typeof lunaFinal[number],mode:typeof paths[number],expression:string){
  const calls:Record<string,unknown>[]=[];
  const client=new OpenAI({apiKey:"offline",fetch:async(url,init)=>{
    const req=await new Request(url,init).json();
    const data=JSON.parse(req.input[0].content);
    calls.push(data);
    assert.ok(req.instructions.includes(calculationInstructions));
    assert.ok(!data.facts && !data.id && !data.records && !data.sources);
    assert.equal(req.reasoning.effort,"medium");
    assert.equal(req.max_output_tokens,4000);
    assert.ok(JSON.stringify(req).length<10000);
    const rule={expression,method:"Compute from the supplied columns."};
    const answer=mode==="shared-rule" ? rule : {
      results:Object.fromEntries(data.rows.map((row:{field:string})=>[row.field,rule])),
    };
    return Response.json({object:"response",status:"completed",usage:{input_tokens:900,output_tokens:200},
      output:[{type:"message",role:"assistant",content:[{type:"output_text",text:JSON.stringify(answer)}]}]});
  }});
  const row=await evaluate(task,mode==="single"?"single":"parallel",openAITransport(client,undefined,0),
    new AbortController().signal,true,mode==="concurrent-writers");
  assert.equal(row.calls,mode==="concurrent-writers"?task.facts.length:1);
  assert.equal(calls.length,row.calls);
  return {row,calls};
}

test("offline formulas reproduce all 108 keys and citations with identical calculator inputs in every mode",async()=>{
  for(const task of lunaFinal){
    const inputs=[];
    for(const path of paths){
      const {row,calls}=await simulated(task,path,checks[task.id.slice(6)]);
      assert.ok(structuredPass(task,row),[task.id,path,...row.issues,...(row.branchErrors??[])].join(" "));
      assert.deepEqual(row.report!.sections.map(s=>s.references),task.facts.map(f=>f.sources));
      assert.equal(row.recoveries,undefined);
      inputs.push(calls);
    }
    const [[{rows,...common}],[shared],parallel]=inputs;
    assert.deepEqual(shared,common);
    assert.deepEqual(parallel.flatMap(r=>r.rows),rows);
    for(const {rows:local,...context} of parallel){
      assert.equal((local as unknown[]).length,1);
      assert.deepEqual(context,common);
    }
  }
});

test("no strategy accepts invented values, uncited columns or injected expressions",async()=>{
  for(const path of paths) for(const expr of ["A+999","X+G","process.exit(1)","A=70","A/0"]){
    const {row}=await simulated(lunaFinal[0],path,expr);
    assert.equal(row.outcome,"error",path+" "+expr);
    assert.equal(row.recoveries,undefined);
    assert.ok(!row.report);
  }
});

test("regressions for conditional arithmetic, two-sided margins, top-k means and signed differences",async()=>{
  for (const [id,expr] of [
    ["signal","max(0,min(B,D,F+G)-max(A,C,E+G)-2*H)"],
    ["freight","max(0,ceil((abs(A+C+E*G-B-D-F*G)-H)/(2*G)))"],
    ["grader","(A+B+C+D-min(A,B,C,D))/3-E+min(F,G)≥H"],
    ["lift","ceil(G/H)*D+B+C<=A AND ceil(G/H)*F<=E?YES:NO"],
    ["ladder","max(0,ceil((H-A*C-B*D+E-floor(A/F)*G)/C))"],
    ["paving","max(0,floor((A+C)/(B+C))*D-E+F+G+H)"],
  ]){
    const task=lunaFresh.find(t=>t.id==="fresh-luna-"+id)!;
    for(const path of paths){
      const {row}=await simulated(task,path,expr);
      assert.ok(structuredPass(task,row),[task.id,path,...row.issues,...(row.branchErrors??[])].join(" "));
    }
  }
});
