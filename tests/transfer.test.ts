import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { holdout } from "../lib/holdout.ts";
import { transfer } from "../lib/transfer.ts";
import { challengeSystems, gradeAnswer, gradeFields, totals, type Result } from "../lib/evals.ts";
import { requestSchema } from "../lib/contracts.ts";
import { measurements } from "../lib/server/tools/index.ts";

test("fresh quantitative targets follow from the records", () => {
  const tiles = 32*25*7/8*94/100;
  const trees = 48+72, fruit = 48*15 + 72*20;
  const salt = 90*16, remaining = salt*(90-30)/90;
  const b = 840*18/42;
  let copies = 1;
  while (102+4*copies >= 18+7*copies) copies++;
  const moving = 60*(6/3+9/6);
  const answers = [
    [tiles, Math.floor(tiles/24), tiles%24],
    [trees, fruit, fruit/trees],
    [salt, remaining, remaining/(90-30+20)],
    [b,b*15/36,"CW"],
    [copies,102+4*copies,18+7*copies-(102+4*copies)],
    [6+9,moving,moving+25],
  ];
  answers.forEach((row,i) => {
    assert.deepEqual(transfer[i].facts.map(f=>f.label.split("=")[1]),row.map(String));
  });
});

test("fresh qualitative targets satisfy the policies, constraints and handoffs",()=>{
  const action = (recall:boolean, available:number, target:number) =>
    recall ? "HOLD" : available < target ? "BUY" : "SKIP";
  const labels = ["MIX","APPLES","PEARS"];
  const possible = labels.flatMap(a=>labels.flatMap(b=>labels.map(c=>[a,b,c])))
    .filter(row=>new Set(row).size===3 && row[0]!=="APPLES" && row.every((v,i)=>v!==labels[i]));
  assert.equal(possible.length,1);
  const desks = {P:"Red", R:"Blue", S:"Red"} as const;
  const shift = {Red:"ALI",Blue:"WONG"};
  const rows = [
    [action(false,7+5,12),action(false,4+1,7),action(true,1,9)],
    possible[0],
    Object.values(desks).map(desk=>shift[desk]),
  ];
  rows.forEach((row,i)=>assert.deepEqual(transfer[i+6].facts.map(f=>f.label.split("=")[1]),row));
});

for (const [file,suite] of [
  ["holdout-intermediate",holdout], ["holdout-general",holdout], ["transfer-first",transfer],
  ["holdout-final",holdout], ["transfer-final",transfer],
] as const) {
  test(file+" has exactly one live result per system and case, regraded with the original scorer",()=>{
    const {results,total}:{results:Result[];total:unknown}=JSON.parse(
      readFileSync(new URL("../eval-results/"+file+".json",import.meta.url),"utf8"));
    assert.equal(results.length,suite.length*challengeSystems.length);
    assert.deepEqual(totals(results),total);
    for(const scenario of suite){
      const {question,records}=scenario;
      requestSchema.parse({question,records});
      assert.deepEqual(measurements(question,records.map((quote,i)=>({id:i+1,quote}))),[]);
      for(const system of challengeSystems){
        const rows=results.filter(r=>r.id===scenario.id && r.system===system);
        assert.equal(rows.length,1);
        const [r]=rows;
        assert.equal(r.model,"gpt-5.4-mini");
        assert.deepEqual(r.fields,gradeFields(scenario,r.outcome==="error"?undefined:r.report));
        if(r.outcome==="error") assert.ok(r.issues.length);
        else assert.deepEqual(r.issues,gradeAnswer(scenario,r.report));
      }
    }
  });
}
