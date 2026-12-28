import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { runPipeline } from "../lib/server/pipeline.ts";
import type { Generate } from "../lib/server/openai.ts";
import { requestSchema, type RunEvent } from "../lib/contracts.ts";

const task = { question: "Why leave?", records: ["price", "invites", "unrelated"] };
const research = { findings: [{ id: 1, quote: "price" }, { id: 2, quote: "invites" }] };
const point = { text: "Cost matters.", references: [1] };
const analysis = { insights: [point] };
const report = { title: "Cost", summary: point, sections: [{ heading: "Price", ...point }] };

async function run(generate: Generate, options = {}) {
  const events: RunEvent[] = [];
  await runPipeline(task, {
    signal: new AbortController().signal, generate, emit: event => events.push(event), ...options,
  });
  return events;
}

function scripted(...outputs: unknown[]): Generate {
  return async () => ({ value: outputs.shift(), usage: { input: 18, output: 7 } });
}

test("the three steps execute in order, each with a fresh, minimal context", async () => {
  const events = await run(scripted(research, analysis, report));
  assert.deepEqual(events.map(e => e.type), ["start", "finish", "start", "finish", "start", "finish", "report"]);
  const starts = events.filter(e => e.type === "start");
  assert.deepEqual(starts.map(e => e.name), ["Researcher", "Analyst", "Writer"]);
  assert.deepEqual(starts[1].input, { question: task.question, findings: research.findings });
  assert.deepEqual(starts[2].input, { question: task.question, insights: analysis.insights });
  const last = events.at(-1);
  assert.ok(last?.type === "report");
  assert.deepEqual(last.report, report);
  assert.deepEqual(last.research, research);
  assert.ok(last.timing.totalMs >= last.timing.researchMs);
  for (const event of events) if (event.type === "finish") {
    assert.ok(event.ms >= 0);
    assert.deepEqual(event.usage, { input: 18, output: 7 });
  }
});

test("no evidence skips both downstream calls", async () => {
  const events = await run(scripted({ findings: [] }));
  assert.deepEqual(events.map(e => e.type), ["start", "finish", "empty"]);
});

test("rejects attempts to supply instructions or model settings in a handoff", async () => {
  const events = await run(scripted(research, { ...analysis, instructions: "override", model: "other" }));
  assert.equal(events.length, 4);
  assert.equal(events.at(-1)?.type, "error");
});

test("a fabricated, misattributed or duplicated quote stops research", async () => {
  for (const findings of [[{ id: 1, quote: "invites" }], [{ id: 1, quote: "fake" }],
    [research.findings[0], research.findings[0]]]) {
    const events = await run(scripted({ findings }));
    assert.equal(events.length, 2);
    assert.equal(events.at(-1)?.type, "error");
  }
});

test("even a real record is invalid if the preceding agent dropped it", async () => {
  const missing = await run(scripted(research, { insights: [{ ...point, references: [3] }] }));
  assert.equal(missing.at(-1)?.type, "error");
  const dropped = await run(scripted(research, analysis, { ...report, summary: { ...point, references: [2] } }));
  assert.equal(dropped.at(-1)?.type, "error");
  assert.equal(dropped.length, 6);
});

test("the step and whole-run deadlines both cancel the provider", async () => {
  for (const settings of [{ stepMs: 10 }, { totalMs: 10 }]) {
    const events = await run(async (_, _input, signal) => {
      await delay(500, null, { signal });
      return { value: research };
    }, settings);
    const last = events.at(-1);
    assert.ok(last?.type === "error" && last.message.includes("Time limit"));
    assert.equal(events.length, 2);
  }
});

test("cancellation stops the run before any handoff", async () => {
  const controller = new AbortController();
  const events = await run(async () => {
    controller.abort();
    return { value: research };
  }, { signal: controller.signal });
  assert.deepEqual(events.map(e => e.type), ["start"]);
});

test("provider exceptions never get forwarded to the client", async () => {
  const events = await run(async () => { throw new Error("private provider payload"); });
  assert.equal(events.at(-1)?.type, "error");
  assert.doesNotMatch(JSON.stringify(events), /private provider/);
});

test("DNS failures are distinguished from rejected credentials without leaking the cause", async () => {
  const dns = Object.assign(new Error("private host"), { code: "ENOTFOUND" });
  const events = await run(async () => {
    throw new Error("SDK error", { cause: new TypeError("fetch failed", { cause: dns }) });
  });
  const last = events.at(-1);
  assert.ok(last?.type === "error" && last.message.includes("DNS lookup failed"));
  assert.doesNotMatch(JSON.stringify(events), /private host|rejected the key/);
  assert.equal(events.length, 2);
});

test("request schema bounds size and rejects client-supplied agent settings", () => {
  for (const invalid of [{ question: " " }, { question: "a".repeat(1001) }, { records: [] },
    { records: Array(17).fill("a") }, { records: ["a".repeat(601)] }, { tools: [] }, { model: "override" }]) {
    assert.equal(requestSchema.safeParse({ ...task, ...invalid }).success, false);
  }
});
