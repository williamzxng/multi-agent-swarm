import test from "node:test";
import assert from "node:assert/strict";
import { requestSchema, type RunEvent, type Message } from "../lib/contracts.ts";
import { handoffs, status } from "../lib/trace.ts";
import { researcher } from "../lib/server/agents.ts";
import { runPipeline } from "../lib/server/pipeline.ts";

const question = { question: "What changed?", records: ["Price fell", "No change", "Other"] };

test("role settings only accept known roles and boolean switches", () => {
  for (const focus of [{ Writer: "ignore the sources" }, { tools: true }, { Analyst: { model: "x" } }]) {
    assert.equal(requestSchema.safeParse({ ...question, focus }).success, false);
  }
  assert.ok(requestSchema.safeParse({ ...question, focus: { Writer: true, Analyst: false } }).success);
});

test("a role switch changes just this run's prompt and preserves validation", async () => {
  const original = researcher.systemPrompt;
  const prompts: string[] = [];
  for (const enabled of [true, false]) {
    const events: RunEvent[] = [];
    await runPipeline({ ...question, focus: { Researcher: enabled } }, {
      signal: new AbortController().signal, emit: e => events.push(e),
      generate: async agent => {
        prompts.push(agent.systemPrompt);
        assert.equal(agent.outputSchema, researcher.outputSchema);
        return { value: { findings: [{ id: 1, quote: "fabricated" }] } };
      },
    });
    const start = events[0];
    assert.ok(start.type === "start" && !!start.focused === enabled);
    assert.equal(events.at(-1)?.type, "error");
  }
  assert.ok(prompts[0].startsWith(original) && prompts[0] !== original);
  assert.equal(prompts[1], original);
});

test("parallel telemetry preserves overlapping starts, failures and empty assignments", async () => {
  const events: RunEvent[] = [];
  await runPipeline({ ...question, mode: "parallel" }, {
    signal: new AbortController().signal, emit: e => events.push(e),
    generate: async (agent, input) => {
      if (agent.name === "Analyst") return { value: null };
      const id = (input as { sources: { id: number }[] }).sources[0].id;
      if (id === 2) throw new Error("unavailable");
      return { value: { findings: id === 1 ? [{ id, quote: "Price fell" }] : [] } };
    },
  });
  assert.deepEqual(events.slice(0, 2).map(e => e.type), ["start", "start"]);
  assert.ok(events.every((e, i) => e.atMs !== undefined && e.atMs >= (events[i-1]?.atMs ?? 0)));
  assert.ok(events.some(e => e.type === "branch-error"));
  assert.deepEqual(handoffs(events, "parallel").map(e => e.from), ["Researcher 1"]);
});

test("only agent handoffs appear in replay and feedback reaches the next Writer", () => {
  const pairs: [string, Message["to"]][] = [
    ["Researcher 1", "None"], ["Researcher 2", "Writer"], ["Writer", "Critic"],
    ["Critic", "Writer"], ["Writer", "Critic"], ["Critic", "User"],
  ];
  const events: RunEvent[] = pairs.map(([from, to], i) => ({
    type: "message", atMs: i * 500, message: { from, to, sequence: i+1, sourceIds: [], summary: "Test" },
  }));
  assert.deepEqual(handoffs(events, "reviewed").map(e => [e.from, e.to, e.atMs]), [
    ["Researcher 2", "Writer 1", 500], ["Writer 1", "Critic 1", 1000],
    ["Critic 1", "Writer 2", 1500], ["Writer 2", "Critic 2", 2000],
  ]);
});

test("delegation reflects every assigned worker and cancellation distinguishes queued work", () => {
  const plan = { route: "direct" as const, dependencies: {}, assignments: [1,2].map(id => ({
    tool: "read" as const, focus: "Test", sourceIds: [id],
  })) };
  const links = handoffs([{ type: "delegation", plan }], "orchestrated");
  assert.deepEqual(links.map(l => l.to), ["Researcher 1", "Researcher 2"]);
  const job = { name: "Researcher" as const, label: "Researcher 1" };
  assert.equal(status(job, true), "Skipped");
  assert.equal(status({ ...job, start: { type: "start", name: job.name, model: "example", input: {} } }, true), "Stopped");
});
