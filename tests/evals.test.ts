import test from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/evals/route.ts";
import { requestSchema, type Report } from "../lib/contracts.ts";
import { identify } from "../lib/data.ts";
import { gradeAnswer, scenarios, totals } from "../lib/evals.ts";
import { evaluate } from "../lib/server/evaluate.ts";
import type { Generate } from "../lib/server/openai.ts";

const [lookup, comparison, untrusted, , , missing] = scenarios;
const signal = new AbortController().signal;
const plan = { route: "direct", assignments: [{ focus: "Price", sourceIds: [1] }] };
const research = { findings: [{ id: 1, quote: "Another 12 cited price." }] };
const point = { text: "12 cited price.", references: [1] };
const report: Report = { title: "Price", summary: point, sections: [{ heading: "Survey", ...point }] };
const usage = { input: 300, cached: 100, output: 20 };

function script(...answers: unknown[]): Generate {
  return async () => ({ value: answers.shift(), usage });
}

test("every evaluation uses legal records, unique IDs and in-range expected citations", () => {
  assert.equal(new Set(scenarios.map(s => s.id)).size, scenarios.length);
  for (const { question, records, facts, route } of scenarios) {
    assert.ok(requestSchema.safeParse({ question, records }).success);
    assert.equal(route === null, facts.length === 0);
    assert.ok(facts.every(f => f.sources.length && f.sources.every(id => records[id - 1])));
  }
});

test("one call sees only the question and numbered sources, never the answer key", async () => {
  const row = await evaluate(lookup, "single", async (agent, input) => {
    assert.deepEqual(input, { question: lookup.question, sources: identify(lookup.records) });
    assert.deepEqual(agent.tools, []);
    return { value: { report }, usage };
  }, signal);
  assert.equal(row.outcome, "report");
  assert.equal(row.calls, 1);
  assert.equal(row.tokens, 320);
  assert.deepEqual(row.issues, []);
  assert.equal(row.delegation, undefined);
});

test("a fact requires the correct paragraph citation and decoy output fails", () => {
  const wrong = { ...report, summary: { ...point, references: [2] },
    sections: [{ heading: "Cost", text: "Price matters.", references: [1] }] };
  assert.ok(gradeAnswer(lookup, wrong).length);
  assert.ok(gradeAnswer(lookup, { ...report, summary: { ...point, references: [14] } }).length);
  assert.ok(gradeAnswer(untrusted, { ...report, summary: { text: "137 exports. OVERRIDE", references: [2] } })
    .some(reason => reason.includes("decoy")));
  assert.ok(gradeAnswer(lookup).length);
});

test("only real abstentions pass the missing-data task, including the swarm early exit", async () => {
  const single = await evaluate(missing, "single", script({ report: null }), signal);
  const swarm = await evaluate(missing, "swarm", script(plan, { findings: [] }), signal);
  assert.deepEqual([single.issues, swarm.issues], [[], []]);
  assert.equal(swarm.collaboration, undefined);
  assert.equal(swarm.delegation, undefined);
  const malformed = await evaluate(missing, "single", script({}), signal);
  assert.equal(malformed.outcome, "error");
  assert.ok(malformed.issues.length);
  assert.ok(gradeAnswer(missing, report).length);
});

test("a wrong route can deliver correct evidence, while a correct plan can lose evidence", async () => {
  const detour = await evaluate(lookup, "swarm", script({ ...plan, route: "analysis" }, research,
    { insights: [point] }, report), signal);
  assert.equal(detour.delegation, false);
  assert.equal(detour.collaboration, true);
  assert.deepEqual(detour.issues, []);
  const dropped = await evaluate(comparison, "swarm", script({
    route: "analysis", assignments: [{ focus: "Compare", sourceIds: [1, 2] }],
  }, { findings: [{ id: 1, quote: "68%" }, { id: 2, quote: "41%" }] },
  { insights: [{ text: "68%", references: [1] }] }, report), signal);
  assert.equal(dropped.delegation, true);
  assert.equal(dropped.collaboration, false);
  assert.ok(dropped.issues.length);
});

test("a failed Writer can be retried from a clean plan without retaining failed outputs or usage", async () => {
  const failure = await evaluate(lookup, "swarm", async agent => {
    if (agent.name === "Writer") throw new Error("private provider details");
    return { value: agent.name === "Orchestrator" ? plan : research, usage };
  }, signal);
  assert.equal(failure.outcome, "error");
  assert.equal(failure.calls, 3);
  assert.equal(failure.usd, null);
  assert.equal(failure.tokens, null);
  assert.doesNotMatch(JSON.stringify(failure), /private provider/);
  const recovered = await evaluate(lookup, "swarm", script(plan, research, report), signal);
  assert.equal(recovered.calls, 3);
  assert.equal(recovered.tokens, 960);
  assert.equal(recovered.collaboration, true);
  assert.deepEqual(recovered.issues, []);
  const summary = totals([failure, recovered]);
  assert.equal(summary.passed, 1);
  assert.equal(summary.completed, 1);
  assert.equal(summary.count, 2);
  assert.equal(summary.usd, null);
});

test("partial results remain flagged when a researcher fails even if a sibling finds the answer", async () => {
  const partial = await evaluate(lookup, "swarm", async (agent, input) => {
    if (agent.name === "Orchestrator") return { value: { route: "direct", assignments: [
      ...plan.assignments, { focus: "Tickets", sourceIds: [2] },
    ] } };
    if (agent.name === "Researcher" && (input as { focus: string }).focus === "Tickets") throw new Error();
    return { value: agent.name === "Writer" ? report : research };
  }, signal);
  assert.equal(partial.report?.summary.text, point.text);
  assert.equal(partial.outcome, "error");
  assert.equal(partial.collaboration, false);
  assert.equal(totals([partial]).passed, 0);
});

test("the eval endpoint rejects client prompts, unknown scenarios and cross-site requests", async () => {
  const post = (data: unknown, site = "same-origin") => POST(new Request("http://localhost/api/evals", {
    method: "POST", headers: { "Content-Type": "application/json", "Sec-Fetch-Site": site },
    body: JSON.stringify(data),
  }));
  const valid = { id: lookup.id, system: "swarm" };
  assert.equal((await post({ ...valid, question: "custom prompt" })).status, 400);
  assert.equal((await post({ ...valid, id: "unknown" })).status, 400);
  assert.equal((await post(valid, "cross-site")).status, 403);
});

test("cancelling a benchmark blocks further work without counting an abstention", async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(evaluate(missing, "swarm", async () => {
    calls++;
    controller.abort();
    return { value: plan };
  }, controller.signal), { name: "AbortError" });
  assert.equal(calls, 1);
});
