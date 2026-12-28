import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { identify, sample, splitSources, type Mode } from "../lib/data.ts";
import { requestSchema, type Research, type RunEvent } from "../lib/contracts.ts";
import { runPipeline } from "../lib/server/pipeline.ts";
import type { Generate } from "../lib/server/openai.ts";

const task = { question: "Which records matter?", records: sample };
type Group = ReturnType<typeof identify>;
const point = { text: "Exports", references: [8] };
const summary = { title: "Review", summary: point, sections: [{ ...point, heading: "Exports" }] };
const quoteAll = (sources: Group) => ({ findings: sources.map(({ id, text }) => ({ id, quote: text })) });

async function run(mode: Mode, research: (group: Group, signal: AbortSignal) => Promise<Research>,
  signal = new AbortController().signal, timeouts = {}) {
  const events: RunEvent[] = [];
  const generate: Generate = async ({ name }, input, stop) => {
    if (name === "Researcher") return { value: await research((input as { sources: Group }).sources, stop) };
    return { value: name === "Analyst" ? { insights: [point] } : summary };
  };
  await runPipeline({ ...task, mode }, { generate, emit: e => events.push(e), signal, ...timeouts });
  return events;
}

test("both modes assign every source exactly once, including uneven and tiny datasets", () => {
  for (let count = 1; count <= 16; count++) {
    const records = Array.from({ length: count }, (_, i) => "Source " + i);
    const groups = splitSources(records, "parallel");
    assert.deepEqual(groups, splitSources(records, "sequential"));
    assert.equal(groups.length, Math.min(count, 3));
    assert.deepEqual(groups.flat(), identify(records));
    assert.ok(groups.every(g => g.length > 0 && g.length <= 6));
  }
  assert.equal(splitSources(sample, "original").length, 1);
  assert.equal(requestSchema.safeParse({ ...task, mode: "unknown" }).success, false);
  assert.equal(requestSchema.safeParse({ ...task, mode: "parallel", concurrency: 10 }).success, false);
});

test("a free slot starts the queued job before a slow sibling ends, then results merge in source order", async () => {
  const gate = Promise.withResolvers<void>();
  let active = 0, peak = 0;
  const events = await run("parallel", async group => {
    peak = Math.max(++active, peak);
    if (group[0].id === 1) await gate.promise;
    if (group[0].id === 7) gate.resolve();
    active--;
    return quoteAll(group.toReversed());
  });
  assert.equal(peak, 2);
  const steps = events.map(e => "name" in e ? [e.type, e.name, e.batch] : e.type);
  assert.deepEqual(steps.slice(0, 4), [
    ["start", "Researcher", 1], ["start", "Researcher", 2],
    ["finish", "Researcher", 2], ["start", "Researcher", 3],
  ]);
  const analyst = events[6];
  assert.ok(analyst.type === "start" && analyst.name === "Analyst");
  assert.deepEqual(analyst.input, { question: task.question, ...quoteAll(identify(sample)) });
  const last = events.at(-1);
  assert.ok(last?.type === "report");
  assert.deepEqual(last.research, quoteAll(identify(sample)));
  assert.equal(last.report.summary.references[0], 8);
});

test("sequential mode runs the same assignments without overlap and times the full workflow", async () => {
  let active = 0, peak = 0;
  const events = await run("sequential", async group => {
    peak = Math.max(++active, peak);
    await delay(3);
    active--;
    return quoteAll(group);
  });
  assert.equal(peak, 1);
  assert.equal(events.filter(e => e.type === "start").length, 5);
  const last = events.at(-1);
  assert.ok(last?.type === "report");
  assert.ok(last.timing.researchMs > 0 && last.timing.totalMs >= last.timing.researchMs);
});

test("a failed request and a cross-batch quote are isolated from the final report", async () => {
  const events = await run("parallel", async group => {
    if (group[0].id === 1) throw new Error("private");
    if (group[0].id === 4) return { findings: [{ id: 1, quote: sample[0] }] };
    return quoteAll(group);
  });
  assert.equal(events.filter(e => e.type === "branch-error").length, 2);
  assert.doesNotMatch(JSON.stringify(events), /private/);
  const last = events.at(-1);
  assert.ok(last?.type === "report");
  assert.deepEqual(last.research, quoteAll(identify(sample).slice(6)));
});

test("a slow branch can time out without cancelling its siblings", async () => {
  const events = await run("parallel", async (group, signal) => {
    if (group[0].id === 1) await delay(500, null, { signal });
    return quoteAll(group);
  }, undefined, { stepMs: 25 });
  assert.ok(events.some(e => e.type === "branch-error" && e.batch === 1));
  assert.equal(events.at(-1)?.type, "report");
});

test("no usable findings stops analysis, distinguishing incomplete coverage from no matches", async () => {
  for (const scenario of ["all failed", "mixed", "no matches"]) {
    const events = await run("parallel", async group => {
      if (scenario === "all failed" || (scenario === "mixed" && group[0].id === 1)) throw new Error();
      return { findings: [] };
    });
    assert.equal(events.at(-1)?.type, scenario === "no matches" ? "empty" : "error");
    assert.ok(events.every(e => !("name" in e) || e.name === "Researcher"));
  }
});

test("cancellation and the overall deadline stop both workers and leave the third queued", async () => {
  for (const cancel of [true, false]) {
    const controller = new AbortController();
    let aborted = 0;
    const events = await run("parallel", async (group, signal) => {
      if (cancel && group[0].id === 4) controller.abort();
      try { await delay(500, null, { signal }); }
      finally { if (signal.aborted) aborted++; }
      return quoteAll(group);
    }, controller.signal, { totalMs: 25 });
    assert.equal(aborted, 2);
    assert.equal(events.filter(e => e.type === "start").length, 2);
    assert.equal(events.at(-1)?.type, cancel ? "start" : "error");
  }
});
