import assert from "node:assert/strict";
import test from "node:test";
import { requestSchema, reportSchema, type Report } from "../lib/contracts.ts";
import { gradeAnswer, gradeFields, type Scenario } from "../lib/evals.ts";
import { challenges, evidenceCases } from "../lib/challenges.ts";
import { evaluate } from "../lib/server/evaluate.ts";

const [orders, rates, render, incidents, stock, accounts] = challenges;
const expected = (s: Scenario) => s.facts.map(f => f.label.split("=")[1]);
function correct(s: Scenario): Report {
  const parts = s.facts.map(f => ({ heading: "Result", text: f.label, references: f.sources }));
  return { title: "Results", summary: { text: parts[0].text, references: parts[0].references }, sections: parts.slice(1) };
}

test("all challenges fit request and citation limits and have attainable full marks", () => {
  assert.equal(new Set(challenges.map(s => s.id)).size, 6);
  for (const s of [...challenges, ...evidenceCases]) {
    assert.ok(requestSchema.safeParse({ question: s.question, records: s.records }).success);
    const report = reportSchema.parse(correct(s));
    assert.deepEqual(gradeAnswer(s, report), []);
    assert.equal(gradeFields(s, report).cited, 3);
    assert.equal(gradeFields(s).correct, 0);
  }
});

test("answer keys match independent ledger, cohort, critical path and transfer calculations", () => {
  const retained = [145, 319-46, 174, 281, 192, 457-73, 266, 341-39];
  const net = retained.reduce((a,b) => a+b, 0);
  assert.deepEqual(expected(orders), [retained.length, net, Math.floor(net*93/100)].map(String));
  assert.deepEqual(expected(rates), [((86+180)*100/550).toFixed(2), ((360+32)*100/550).toFixed(2),
    (86/100 > 360/450 && 180/450 > 32/100) ? "A" : "B"]);
  const cache = Math.max(37, 23) + 48 + 9 + 17;
  const image = 23 + 42 + 31;
  const start = Math.max(cache, image);
  assert.deepEqual(expected(render), [start, start + 26 + 11, start - image].map(String));
  const closing = [438 - 76 + 54 + 35 - 17 - 63, 276 + 76 - 91 + 22 - 13 - 57, 319 + 91 - 54 + 46 - 24 - 42];
  assert.deepEqual(expected(stock), closing.map(String));
});

test("count each incident minute once per node and each account once per list", () => {
  const windows = [3,6,8].map(id => [...incidents.records[id-1].matchAll(/\[(\d+),(\d+)\)/g)]);
  const unhealthy = Array.from({ length: 100 }, (_, t) =>
    windows.filter(node => node.some(([, a, b]) => Number(a) <= t && t < Number(b))).length);
  assert.deepEqual(expected(incidents), [1,2,3].map(n => String(unhealthy.filter(v => v >= n).length)));
  const lists = [1,4,7,5,8].map(id => new Set(accounts.records[id-1].match(/\d{3}/g)));
  const events = lists.slice(0,3);
  const ids = [...new Set(events.flatMap(s => [...s]))];
  const shared = ids.filter(id => events.filter(s => s.has(id)).length >= 2);
  const triple = shared.filter(id => events.every(s => s.has(id)));
  const eligible = shared.filter(id => !lists[3].has(id) && !lists[4].has(id));
  assert.deepEqual(expected(accounts), [shared.length, triple.length, eligible.length].map(String));
});

test("the grader separates citation failures, numeric near misses and contradictory claims", () => {
  const report = correct(orders);
  report.summary.references = [1];
  assert.equal(gradeFields(orders, report).correct, 3);
  assert.equal(gradeFields(orders, report).cited, 2);
  assert.equal(gradeAnswer(orders, report).length, 1);
  for (const text of ["Count=80", "Count=8.1", "Count=8,000", "Count=8 then Count=7", "Discount=8"]) {
    report.summary.text = text;
    assert.equal(gradeFields(orders, report).correct, 2, text);
  }
});

test("Reviewed uses the last draft while retaining first-draft performance and unresolved objections", async () => {
  const scenario = { ...orders, records: ["Eight retained."] ,
    facts: [{ ...orders.facts[0], sources: [1] }] };
  const part = { text: "Count=8", references: [1] };
  const good = { title: "Orders", summary: part, sections: [{ heading: "Totals", ...part }] };
  const bad = { title: "Orders", summary: { ...part, text: "Count=9" }, sections: [{ heading: "Totals", ...part, text: "Count=9" }] };
  const critique = { checks: [0,1].map(part => ({ part, references: [1], verdict: "revise", reason: '[1] "Eight retained." Check totals against the source.' })) };
  const answers = [{ findings: [{ id: 1, quote: "Eight retained." }], handoff: "Writer", summary: "Eight" },
    bad, critique, good, critique];
  const result = await evaluate(scenario, "reviewed", async () => ({ value: answers.shift() }), new AbortController().signal);
  assert.equal(result.review?.rounds, 2);
  assert.equal(result.review?.initial.correct, 0);
  assert.equal(result.fields?.correct, 1);
  assert.equal(result.review?.disputed, true);
  assert.equal(result.calls, 5);
  assert.equal(result.delegation, undefined);
});

test("ordinary prose is not a second text assignment, while explicit conflicts still fail", () => {
  const s = evidenceCases[0];
  const report = correct(s);
  report.summary.text += ". Amber is a production alert from Relay.";
  assert.equal(gradeFields(s, report).correct, 3);
  report.summary.text += " Amber=NIA.";
  assert.equal(gradeFields(s, report).correct, 2);
});
