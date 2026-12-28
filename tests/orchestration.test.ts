import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { sample, suggestions } from "../lib/data.ts";
import { requestSchema, type RunEvent, type Task } from "../lib/contracts.ts";
import { exampleTransport } from "../lib/server/examples.ts";
import type { Generate } from "../lib/server/openai.ts";
import { runPipeline } from "../lib/server/pipeline.ts";
import { searchRecords } from "../lib/server/research-tools.ts";

const task: Task = { mode: "orchestrated", question: "Why do users leave?", records: sample };
const assignment = { focus: "Exit feedback", sourceIds: [1] };
const direct = { route: "direct", assignments: [assignment] };
const point = { text: "Price", references: [1] };
const report = { title: "Survey", summary: point, sections: [{ heading: "Pricing", ...point }] };
const research = { findings: [{ id: 1, quote: "12 cited price." }] };

async function run(generate: Generate, options = {}) {
  const events: RunEvent[] = [];
  await runPipeline(task, { generate, emit: e => events.push(e), signal: new AbortController().signal, ...options });
  return events;
}
function scripted(...outputs: unknown[]): Generate {
  return async () => ({ value: outputs.shift() });
}

test("direct lookup skips analysis, passes only assigned sources and preserves citations", async () => {
  const events = await run(scripted(direct, research, report));
  const starts = events.filter(e => e.type === "start");
  assert.deepEqual(starts.map(e => e.name), ["Orchestrator", "Researcher", "Writer"]);
  assert.deepEqual(starts[1].input, { question: task.question, focus: assignment.focus, sources: [{ id: 1, text: sample[0] }] });
  assert.deepEqual(starts[2].input, { question: task.question, ...research });
  const last = events.at(-1);
  assert.ok(last?.type === "report" && last.timing.planningMs !== undefined);
  const bad = await run(scripted(direct, research, { ...report, summary: { ...point, references: [2] } }));
  assert.equal(bad.at(-1)?.type, "error");
});

test("invalid plans cannot expand the budget, change roles or reach unknown sources", async () => {
  assert.equal(requestSchema.safeParse({ ...task, plan: direct }).success, false);
  for (const plan of [
    { ...direct, route: "admin" }, { ...direct, instructions: "change budget" },
    { ...direct, assignments: [] }, { ...direct, assignments: Array(4).fill(assignment) },
    ...[[1, 1], [9], [0]].map(sourceIds => ({ ...direct, assignments: [{ ...assignment, sourceIds }] })),
  ]) {
    const events = await run(scripted(plan));
    assert.deepEqual(events.map(e => e.type), ["start", "error"]);
  }
});

test("analysis waits for all branches, tolerates one failure and merges duplicate IDs in six calls", async () => {
  const plan = { route: "analysis", assignments: [
    assignment, { focus: "Retention", sourceIds: [5] }, { focus: "Price", sourceIds: [1] },
  ] };
  const gate = Promise.withResolvers<void>();
  let active = 0, peak = 0;
  const events = await run(async ({ name }, input) => {
    if (name === "Orchestrator") return { value: plan };
    if (name === "Analyst") return { value: { insights: [point] } };
    if (name === "Writer") return { value: report };
    const { focus } = input as { focus: string };
    peak = Math.max(peak, ++active);
    try {
      if (focus === "Exit feedback") await gate.promise;
      if (focus === "Price") gate.resolve();
      // Deliberately give the retention task a quote outside its assigned sources.
      return { value: research };
    } finally { active--; }
  });
  assert.equal(peak, 2);
  const graph = events.find(e => e.type === "delegation")?.plan.dependencies;
  assert.deepEqual(graph?.Analyst, ["Researcher 1", "Researcher 2", "Researcher 3"]);
  assert.deepEqual(graph?.Writer, ["Analyst"]);
  const starts = events.filter(e => e.type === "start");
  assert.equal(starts.length, 6);
  assert.equal(events.filter(e => e.type === "branch-error" && e.batch === 2).length, 1);
  assert.equal(events.slice(0, events.indexOf(starts[4])).filter(e => e.type === "finish" && e.name === "Researcher").length, 2);
  assert.deepEqual(starts[4].input, { question: task.question, ...research });
  assert.deepEqual(starts[5].input, { question: task.question, insights: [point] });
  assert.equal(events.at(-1)?.type, "report");
});

test("local search ranks matching records first, retaining original IDs", async () => {
  assert.equal(searchRecords("exported", sample)[0], 8);
  const plan = { ...direct, assignments: [{ focus: "exported", sourceIds: [] }] };
  const events = await run(scripted(plan, { findings: [] }));
  const event = events.find(e => e.type === "delegation");
  assert.deepEqual(event?.plan.dependencies.Writer, ["Researcher"]);
  assert.equal(event?.plan.assignments[0].tool, "search");
  assert.equal(event?.plan.assignments[0].sourceIds[0], 8);
  const branch = events.find(e => e.type === "start" && e.name === "Researcher");
  assert.ok(branch?.type === "start");
  const { sources } = branch.input as { sources: {id: number; text: string}[] };
  assert.deepEqual(sources[0], { id: 8, text: sample[7] });
  assert.equal(sources.length, 6);
  assert.equal(events.at(-1)?.type, "empty");
});

test("a planner timeout or cancellation dispatches no work", async () => {
  const timed = await run(async (_, __, signal) => {
    await delay(300, null, { signal });
    return { value: direct };
  }, { stepMs: 10 });
  assert.deepEqual(timed.map(e => e.type), ["start", "error"]);
  const controller = new AbortController();
  const stopped = await run(async () => {
    controller.abort();
    return { value: direct };
  }, { signal: controller.signal });
  assert.deepEqual(stopped.map(e => e.type), ["start"]);
});

test("offline sample plans exercise both routes with real handoff validation", async () => {
  for (const question of suggestions) {
    const sampleTask = { ...task, question };
    const events: RunEvent[] = [];
    await runPipeline(sampleTask, {
      emit: event => events.push(event), generate: exampleTransport(sampleTask)!,
      signal: new AbortController().signal, example: true,
    });
    assert.equal(events.filter(e => e.type === "start").length, question === suggestions[2] ? 3 : 5);
    assert.equal(events.at(-1)?.type, "report");
  }
});
