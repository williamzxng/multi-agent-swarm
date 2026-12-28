import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scale, quantities, decisions, reconciliation } from "../lib/scale.ts";
import { holdout } from "../lib/holdout.ts";
import { transfer } from "../lib/transfer.ts";
import { blind } from "../lib/blind.ts";
import { challenges,evidenceCases } from "../lib/challenges.ts";
import { scenarios,challengeSystems,type Result } from "../lib/evals.ts";
import { paired,usageEstimate } from "../lib/paired.ts";
import { structuredPass } from "../lib/structured-audit.ts";

test("three balanced groups with no repeated questions or IDs",()=>{
  for (const group of [quantities,decisions,reconciliation]) assert.equal(group.length,12);
  const all=[...scenarios,...holdout,...transfer,...blind,...challenges,...evidenceCases,...scale];
  assert.equal(new Set(all.map(c=>c.id)).size,all.length);
  assert.equal(new Set(all.map(c=>c.question)).size,all.length);
  for(const s of scale) assert.ok(s.facts.every(f=>f.sources.every(n=>s.records[n-1])));
});

test("cross-check both sets of numerical targets",()=>{
  function check(group:typeof scale, keys:(number|string)[][]) {
    assert.equal(group.length,keys.length);
    keys.forEach((row,i)=>assert.deepEqual(group[i].facts.map(f=>f.label.split("=")[1]),row.map(String),group[i].id));
  }
  const bag=18400-1600-950, power=8*9+6/2*12, roll=3200-86, length=176+7+11, mb=(16-4)*75, net=175-92+126-64;
  const time=(13*60+7)-(9*60+48)-25, kits=Math.min(Math.floor((29*8-17)/4),62/2), pages=62+12,sheets=Math.ceil(pages/4), active=Array.from({length:287},(_,i)=>+(i%23<14)).reduce((a,b)=>a+b,0), avail=22*18-12;
  check(quantities,[
  [bag,Math.floor(bag/375),bag%375],[power,power*9/10,power*45],[length,Math.floor(roll/length),roll%length],
  [mb,mb/15,mb/15+7*3+9],[530+net,175+126,175+92+126+64],[600,12+36,48/6],[time,Math.ceil(time/30),17*Math.ceil(time/30)+14],
  [29*8-17,kits,215-4*kits],[21*40,40*.75+5,840/35],[pages,sheets,sheets*150*102/100],[Math.floor(287/23),active,active*3],[avail,avail*7/8,avail*14]]);
  const pool=1540+330-116+21, mins=55+70, peak=35+50, A=460-28-17+6, B=385-20-13, ax=20+19+17-3,by=18+17+16;
  const passed=160-12+80-9+3, remaining=18500-4500-1800*3-1300, frames=540+420-60+360, loans=47+32+18, backs=19+43+8;
  check(reconciliation,[[pool,Math.floor(pool/125),pool%125],[mins,peak,mins+2*peak],[21+19-5,3+4,35/7],[A,B,Math.floor((A+B)/12)],[ax,by,ax-by],[840-19*24,19*24-5,840-5-7],[240,passed,passed/240*100],[5400,remaining,Math.ceil(remaining/1200)],[54-14+7,(26+14)/2,20+20-7],[frames,frames-36,(frames-36)/24],[loans,backs,520-loans+backs],[37*2+26-5,34*2+29,"THYME"]]);
});

const { results }:{results:Result[]} = JSON.parse(readFileSync(
  new URL("../eval-results/swarm-scale-first.json",import.meta.url),"utf8"));
test("compare paired outcomes without counting ties twice or erasing missing usage",()=>{
  assert.deepEqual(paired(results,"reviewed"),{wins:3,losses:0,bothPass:31,bothMiss:2,p:0.25});
  assert.deepEqual(paired(results,"swarm"),{wins:4,losses:2,bothPass:29,bothMiss:1,p:0.6875});
  assert.equal(paired(results.filter(r=>!r.issues.length),"reviewed").p,1);
  assert.equal(usageEstimate(results).missing,3);
  assert.equal(usageEstimate(results.filter(r=>r.usd===null)).usd,null);
  assert.equal(usageEstimate([]).perPass,null);
});
test("independent check of exact structured fields, required citations and explicit conflicts",()=>{
  const cases=challengeSystems.map(system=>scale.filter(s=>structuredPass(s,
    results.find(row=>row.id===s.id && row.system===system)!)).length);
  assert.deepEqual(cases,[33,33,35]);
  const first=scale[0];
  const row=structuredClone(results.find(r=>r.id===first.id)!);
  assert.ok(structuredPass(first,row));
  row.report!.summary.text+=" Usable=7.";
  assert.ok(!structuredPass(first,row));
  row.report!.summary.text="Summary.";
  row.report!.sections[0].references=[];
  assert.ok(!structuredPass(first,row));
});
