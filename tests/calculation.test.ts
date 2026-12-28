import assert from "node:assert/strict";
import test from "node:test";
import OpenAI from "openai";
import { calculate } from "../lib/server/calculator.ts";
import { resolveReport } from "../lib/server/report-checks.ts";
import { delegate } from "../lib/server/research-tools.ts";
import { writer } from "../lib/server/agents.ts";
import { openAITransport } from "../lib/server/openai.ts";

test("calculator respects precedence, grouping, bounds and allowed functions", () => {
  assert.equal(calculate("round((10+7)*100/37,2)"), 45.95);
  assert.equal(calculate("floor(max(4,8)*2.4)-min(9,2)"), 17);
  assert.equal(calculate("count(4,8,3)+sum(1,2)"), 6);
  for (const expression of ["process.exit()", "1/0", "1+2;", "1".repeat(600), "2+".repeat(99)+"3", "round(1,-1)", "max()"]) {
    assert.throws(() => calculate(expression));
  }
});

test("source calculations deduplicate inside each record and respect exclusions", () => {
  const sources = [{ id: 1, quote: "Events · 11 12 12 13" }, { id: 2, quote: "Events · 11 13 14" },
    { id: 3, quote: "Staff · 11" }];
  assert.equal(calculate("members(2,1,2,-3)", sources), 1);
  assert.throws(() => calculate("members(2,1,1)", sources));
  const times = [{ id: 1, quote: "[2,5) [4,10)" }, { id: 2, quote: "[5,9) [10,12)" }];
  assert.equal(calculate("duration(1,1,2)", times), 10);
  assert.equal(calculate("duration(2,1,2)", times), 4);
});

test("resolve expressions only against cited evidence and reject conflicting fields", () => {
  const sources = [{ id: 1, quote: "A · 11 12" }, { id: 2, quote: "B · 12" }];
  const draft = { title: "Overlap", summary: { text: "Total=1", references: [1,2] },
    sections: [{ heading: "Results", text: "Total={{members(2,1,2)}}", references: [1] }] };
  assert.throws(() => resolveReport(draft, sources, []), /Uncited/);
  draft.sections[0].references.push(2);
  assert.equal(resolveReport(draft, sources, []).sections[0].text, "Total=1");
  draft.summary.text = "Total=2";
  assert.throws(() => resolveReport(draft, sources, []), /Conflicting/);
  draft.summary.text = "Missing={{1+2";
  assert.throws(() => resolveReport(draft, sources, []), /Incomplete/);
});

test("broad planning fills gaps within the existing three-worker budget", () => {
  const plan = { route: "analysis" as const, assignments: [
    { focus: "Orders", sourceIds: [1,2] }, { focus: "Exceptions", sourceIds: [2,3] }] };
  const records = Array.from({ length: 16 }, (_, i) => "Record " + i);
  const { assignments } = delegate(plan, records, true);
  assert.equal(assignments.length, 3);
  assert.ok(assignments.every(a => a.sourceIds.length <= 6));
  assert.deepEqual(assignments.flatMap(a => a.sourceIds).sort((a,b) => a-b), records.map((_,i) => i+1));
  assert.deepEqual(delegate(plan, records).assignments[1].sourceIds, [2,3]);
});

test("transient retries are limited per step and shared across a workflow", async () => {
  let requests = 0, retries = 0;
  const client = new OpenAI({ apiKey: "offline", fetch: async () => {
    requests++;
    if (requests === 2) return Response.json({ object: "response", status: "completed",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: "{}" }] }] });
    return Response.json({ error: { message: "Temporary" } }, { status: 503, headers: { "retry-after": "0" } });
  } });
  const generate = openAITransport(client, () => { retries++; });
  const run = () => generate(writer, {}, new AbortController().signal);
  assert.equal((await run()).retries, 1);
  await assert.rejects(run);
  await assert.rejects(run);
  assert.equal(retries, 2);
  assert.equal(requests, 5);
});

test("permanent rejections and aborts never cause another request", async () => {
  for (const status of [400,401,429,503]) {
    let attempts = 0;
    const stop = new AbortController();
    const client = new OpenAI({ apiKey: "offline", fetch: async () => {
      attempts++;
      if (status === 503) stop.abort();
      return Response.json({ error: { message: "Rejected", code: status === 429 ? "insufficient_quota" : "" } }, { status });
    } });
    await assert.rejects(openAITransport(client)(writer, {}, stop.signal));
    assert.equal(attempts, 1);
  }
});

test("the Responses API requests expressions and renders the same answer in both formats", async () => {
  const { evaluate } = await import("../lib/server/evaluate.ts");
  const { challenges } = await import("../lib/challenges.ts");
  const data = { title: "Order count", summary: { text: "Orders retained", references: [1] },
    results: [{ field: "Count", formulaOrCategory: "10-2", method: "Remove two voids.", references: [1,4,6,8] }] };
  const client = new OpenAI({ apiKey: "offline", fetch: async (url, init) => {
    const body = await new Request(url, init).json();
    const single = "report" in body.text.format.schema.properties;
    assert.match(JSON.stringify(body.text.format.schema), /formulaOrCategory/);
    assert.doesNotMatch(body.input[0].content, /Count=8/);
    return Response.json({ object: "response", status: "completed",
      output: [{ type: "message", role: "assistant",
        content: [{ type: "output_text", text: JSON.stringify(single ? {report:data} : data) }] }] });
  } });
  const generate = openAITransport(client);
  const signal = new AbortController().signal;
  // This test exercises the custom expression path with plain prose.
  const prose = { ...challenges[0], question:"Calculate a count from the supplied records.", records: challenges[0].records.map(s=>s.replaceAll("·",",")) };
  const single = await evaluate(prose, "single", generate, signal);
  assert.equal(single.fields?.cited, 1);
  assert.deepEqual(single.calculations, [{formula:"10-2",result:8}]);
  const response = await generate(writer, { question: prose.question, findings: [] }, signal);
  assert.deepEqual(resolveReport(writer.outputSchema.parse(response.value), [], []), single.report);
});
