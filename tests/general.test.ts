import test from "node:test";
import assert from "node:assert/strict";
import { calculate } from "../lib/server/calculator.ts";
import { namedFormat } from "../lib/server/structured-report.ts";
import { resolveReport } from "../lib/server/report-checks.ts";
import { runPipeline } from "../lib/server/pipeline.ts";
import type { RunEvent } from "../lib/contracts.ts";

test("bounded calculator supports statistics, strict thresholds and cyclic units", () => {
  assert.equal(calculate("mean(5,10,6)"),7);
  assert.equal(calculate("median(6,2,1,14)"),4);
  assert.equal(calculate("median(6,2,1)"),2);
  assert.equal(calculate("range(-5,5,2)"),10);
  assert.equal(calculate("above(3,2,3,4,5)"),2);
  assert.equal(calculate("below(3,2,3,4,5)"),1);
  assert.equal(calculate("mod(-1,12)"),11);
  for (const bad of ["mod(1,0)","mod(5)","above(3)","median()"]) assert.throws(()=>calculate(bad));
});

test("named results require exact keys and propagate evidence across numeric dependencies", () => {
  const { render } = namedFormat(["Area","Packs","Spare"]);
  const cell = (formulaOrCategory:string,id:number) => ({references:[id],method:"From records.",formulaOrCategory});
  const basis = {text:"Rectangular area.",references:[1],commonToAll:true};
  const results = { Area:{...cell("6*7",1),dependsOn:[]}, Packs:{...cell("ceil($Area/5)",2),dependsOn:[]}, Spare:{...cell("$Packs*5-$Area",3),dependsOn:[]} };
  const report = render({title:"Coverage",basis,results});
  assert.deepEqual(report.sections[1].references,[2,1]);
  const resolved = resolveReport(report,[],[]);
  assert.match(resolved.sections[2].text,/Spare=3\./);
  assert.deepEqual(resolved.sections[2].references.sort(),[1,2,3]);
  assert.throws(()=>render({title:"Coverage",basis,results:{Area:results.Area}}));
  assert.throws(()=>render({title:"Coverage",basis,results:{...results,Unknown:results.Area}}));
  for(const bad of ["$Area","$Packs","$Unknown","$Area + process.exit()"]){
    const invalid = render({title:"Coverage",basis,results:{...results,Area:{...cell(bad,1),dependsOn:[]}}});
    assert.throws(()=>resolveReport(invalid,[],[]));
  }
});

test("only invalid generated analysis can fall back to independently checked originals", async () => {
  for(const status of [400,403]){
    const events:RunEvent[]=[];
    await runPipeline({question:"Calculate totals. Fields: Total, Double.",mode:"orchestrated",
      records:["Set one contains 3.","Set two contains 8."]}, {
      signal:new AbortController().signal, emit:e=>events.push(e),
      generate:async(agent,input)=>{
        if(agent.name==="Orchestrator")return {value:{route:"analysis",assignments:[{focus:"sets",sourceIds:[1,2]}]}};
        if(agent.name==="Researcher")return {value:{findings:[{id:1,quote:"FULL"}]}};
        if(agent.name==="Analyst")throw Object.assign(new Error(),{status,code:"invalid_response"});
        assert.deepEqual((input as {findings:unknown}).findings,[{id:1,quote:"Set one contains 3."},{id:2,quote:"Set two contains 8."}]);
        return {value:{title:"Count",summary:{text:"From the two sets.",references:[1,2]},
          sections:[{heading:"Total",text:"Total={{3+8}}.",references:[1,2]},
                    {heading:"Double",text:"Double={{2*$Total}}.",references:[1]}]}};
      }
    });
    assert.equal(events.at(-1)?.type,status===400?"report":"error");
    assert.equal(events.some(e=>e.type==="finish"&&e.recovery!==undefined),status===400);
  }
});

test("verified no-match batches stay available for cross-checks without resurrecting failed branches",async()=>{
  for (const empty of [false,true]) {
    const events: RunEvent[]=[];
    await runPipeline({question:"Identify values. Fields: L, R.",mode:"reviewed",
      records:["Left","Right","Invalid branch"]},{
      signal:new AbortController().signal,emit:e=>events.push(e),
      generate:async(agent,input)=>{
        if(agent.name==="Researcher"){
          const {sources:[{id}]}=input as {sources:{id:number}[]};
          if(id===3 && !empty) return {value:{findings:[{id:3,quote:"Fake"}],summary:"Invalid",handoff:"Writer"}};
          if(id===1 && !empty) return {value:{findings:[{id,quote:"FULL"}],summary:"Matched",handoff:"Writer"}};
          return {value:{findings:[],summary:"No match",handoff:"None"}};
        }
        return { value:null };
      }
    });
    const writer=events.find(e=>e.type==="start" && e.name==="Writer");
    if(empty){
      assert.equal(events.at(-1)?.type,"empty");
      assert.ok(!writer);
    } else {
      assert.ok(writer && writer.type==="start");
      assert.deepEqual((writer.input as {findings:unknown}).findings,[{id:1,quote:"Left"},{id:2,quote:"Right"}]);
      assert.ok(events.some(e=>e.type==="message" && e.message.from==="Server" && e.message.sourceIds.join()==="2"));
    }
  }
});

test("report prose cannot introduce assignments or extra calculator expressions",()=>{
  const {render}=namedFormat(["Value"]);
  const basis={text:"Valid records.",references:[1],commonToAll:true};
  for(const method of ["Value=77","Injected {{3+4}}","Value: incorrect"]){
    assert.throws(()=>render({title:"Audit",basis,results:{Value:{references:[1],formulaOrCategory:"12",method}}}));
  }
});

test("failed evaluation branches keep their safe reason and still score zero",async()=>{
  const { evaluate } = await import("../lib/server/evaluate.ts");
  const { transfer } = await import("../lib/transfer.ts");
  const run = await evaluate(transfer[0],"reviewed",async()=>{
    throw Object.assign(new Error("private details"),{status:403});
  },new AbortController().signal);
  assert.equal(run.outcome,"error");
  assert.equal(run.fields?.correct,0);
  assert.equal(run.branchErrors?.length,3);
  assert.match(run.branchErrors![0],/Researcher \d · OpenAI denied access/);
  assert.doesNotMatch(JSON.stringify(run),/private details/);
});
