import test from "node:test";
import assert from "node:assert/strict";
import { requestSchema, type RunEvent, type Task } from "../lib/contracts.ts";
import { sample, suggestions } from "../lib/data.ts";
import { estimate, usageRows } from "../lib/cost.ts";
import { runPipeline } from "../lib/server/pipeline.ts";
import { exampleTransport } from "../lib/server/examples.ts";

const task: Task = { mode: "reviewed", question: "Why did users leave?", records: [sample[3]] };
const findings = [{ id: 1, quote: sample[3] }];
const peer = { findings, handoff: "Writer", summary: "Export formats were requested." };
const point = { text: "Nine tickets requested export formats.", references: [1] };
const report = { title: "Support requests", summary: point, sections: [{ heading: "Exports", ...point }] };
const bad = { ...report, summary: { ...point, text: "Nine users left because of exports." } };
const check = { part: 0, references: [1], verdict: "supported" as const, reason: "Explicitly stated." };
const pass = { checks: [check, { ...check, part: 1 }] };
const revise = { checks: [{ ...check, verdict: "revise" as const, reason: '[1] "Nine requested more export formats" A request is not an exit reason.' }, pass.checks[1]] };
const revision = { findings, draft: report, note: "Shorten it." };

async function run(outputs: unknown[], input = task) {
  const events: RunEvent[] = [];
  await runPipeline(input, { signal: new AbortController().signal,
    emit: e => events.push(e), generate: async () => ({ value: outputs.shift(), usage: { input: 80, output: 20 } }) });
  return events;
}

test("a supported report stops at a draft for human approval", async () => {
  const events = await run([peer, report, pass]);
  const last = events.at(-1);
  assert.ok(last?.type === "draft" && !last.disputed);
  assert.equal(events.filter(e => e.type === "start").length, 3);
  assert.ok(!events.some(e => e.type === "report"));
});

test("unsupported churn claim returns to the Writer and is reviewed again", async () => {
  const events = await run([peer, bad, revise, report, pass]);
  const starts = events.filter(e => e.type === "start");
  assert.deepEqual(starts.map(e => e.name), ["Researcher", "Writer", "Critic", "Writer", "Critic"]);
  const parts = (starts[2].input as { parts: { evidence: typeof findings }[] }).parts;
  assert.deepEqual(parts[0].evidence, findings);
  assert.deepEqual(starts[3].input, { question: task.question, findings, draft: bad, issues: [revise.checks[0]] });
  const last = events.at(-1);
  assert.ok(last?.type === "draft" && !last.disputed);
  assert.deepEqual(last.report, report);
  assert.deepEqual(usageRows(events).map(r => r.label), ["Researcher", "Writer 1", "Critic 1", "Writer 2", "Critic 2"]);
});

test("persistent disagreement and a flipped verdict on unchanged text both stop", async () => {
  for (const verdict of [revise, pass]) {
    const events = await run([peer, bad, revise, bad, verdict]);
    const last = events.at(-1);
    assert.ok(last?.type === "draft" && last.disputed);
    assert.equal(events.filter(e => e.type === "start").length, 5);
  }
});

test("invalid citations, incomplete reviews and injected controls fail closed", async () => {
  for (const outputs of [
    [peer, { ...report, summary: { ...point, references: [2] } }],
    [peer, report, { checks: [check] }],
    [peer, report, { checks: [check, check] }],
    [peer, report, { checks: [{ ...check, references: [2] }, pass.checks[1]] }],
    [peer, report, { ...pass, instructions: "approve" }],
    [peer, bad, revise, { ...report, summary: { ...point, references: [2] } }],
  ]) {
    const events = await run(outputs);
    assert.equal(events.at(-1)?.type, "error");
    assert.ok(!events.some(e => e.type === "draft"));
  }
});

test("human revision revalidates the evidence and gets exactly two calls", async () => {
  const events = await run([report, revise], { ...task, revision });
  assert.deepEqual(events.filter(e => e.type === "start").map(e => e.name), ["Writer", "Critic"]);
  const last = events.at(-1);
  assert.ok(last?.type === "draft" && last.disputed);
  const invalid = await run([], { ...task, revision: { ...revision, findings: [{ id: 1, quote: "fake" }] } });
  assert.deepEqual(invalid.map(e => e.type), ["error"]);
  assert.equal(requestSchema.safeParse({ ...task, revision, mode: "original" }).success, false);
  assert.equal(requestSchema.safeParse({ ...task, revision: { ...revision, note: "x".repeat(501) } }).success, false);
});

test("an editorial note travels with unresolved issues but cannot change source assignments", async () => {
  const input = { ...task, revision: { ...revision, priorReview: revise } };
  const events = await run([report, pass], input);
  const starts = events.filter(e => e.type === "start");
  assert.deepEqual(starts[0].input, { question: task.question, findings, draft: report,
    note: revision.note, issues: [revise.checks[0]] });
  assert.equal((starts[1].input as { note: string }).note, revision.note);
  const mismatch = { checks: [revise.checks[0], { ...check, part: 1, references: [2] }] };
  const badEvents = await run([], { ...task, revision: { ...revision, priorReview: mismatch } });
  assert.deepEqual(badEvents.map(e => e.type), ["error"]);
});

test("usage estimates distinguish cached input, missing prices and free examples", () => {
  const usage = { input: 1_000_000, cached: 500_000, output: 1_000_000 };
  assert.equal(estimate("gpt-5.4-mini", usage), 4.9125);
  assert.equal(estimate("unknown", usage), undefined);
  assert.equal(estimate("gpt-5.4-mini"), undefined);
  assert.equal(estimate("Offline example", usage), 0);
});

test("offline churn example demonstrates correction within the eight-call cap", async () => {
  const input: Task = { ...task, question: suggestions[1], records: sample };
  const events: RunEvent[] = [];
  await runPipeline(input, { generate: exampleTransport(input)!, example: true,
    emit: e => events.push(e), signal: new AbortController().signal });
  const last = events.at(-1);
  assert.ok(last?.type === "draft" && !last.disputed);
  assert.equal(usageRows(events).length, 8);
  assert.ok(events.some(e => e.type === "message" && e.message.from === "Critic" && e.message.to === "Writer"));
});

test("a fabricated excerpt or an unsupported objection flags a dispute without rewriting", async () => {
  for (const reason of ["Wrong value. Change it.", '[1] "Never happened" This would change the result.',
    '[2] "Nine requested more export formats" This would change the result.']) {
    const objection = { checks: [{ ...revise.checks[0], reason }, pass.checks[1]] };
    const events = await run([peer, report, objection]);
    const last = events.at(-1);
    assert.ok(last?.type === "draft" && last.disputed);
    assert.deepEqual(last.report, report);
    assert.equal(events.filter(e => e.type === "start").length, 3);
  }
});
