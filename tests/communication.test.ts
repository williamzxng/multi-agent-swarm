import test from "node:test";
import assert from "node:assert/strict";
import type { Message, PeerResearch, RunEvent, Task } from "../lib/contracts.ts";
import { requestSchema } from "../lib/contracts.ts";
import { sample, suggestions } from "../lib/data.ts";
import { createContext } from "../lib/server/shared-context.ts";
import { runPipeline } from "../lib/server/pipeline.ts";
import type { Generate } from "../lib/server/openai.ts";
import { exampleTransport } from "../lib/server/examples.ts";

const question = "What changes did users report?";
const records = ["Price went up.", "Sharing improved.", "No changes."];
const task: Task = { question, records, mode: "decentralised" };
const insight = { text: "Price rose.", references: [1] };
const analysis = { insights: [insight] };
const report = { title: "Changes", summary: insight, sections: [{ heading: "Price", ...insight }] };
const empty = { findings: [], summary: "Nothing relevant.", handoff: "None" };
function peer(id: number, handoff: PeerResearch["handoff"]): PeerResearch {
  return { findings: [{ id, quote: records[id - 1] }], handoff, summary: "Note " + id };
}
async function run(generate: Generate, input = task) {
  const events: RunEvent[] = [];
  await runPipeline(input, { generate, emit: e => events.push(e), signal: new AbortController().signal });
  return events;
}
function scripted(...outputs: unknown[]): Generate {
  return async () => ({ value: outputs.shift() });
}

test("researchers independently address two inboxes, then Writer receives both", async () => {
  const gate = Promise.withResolvers<void>();
  const events = await run(async ({ name }, input) => {
    if (name === "Writer") return { value: report };
    if (name === "Analyst") return { value: analysis };
    const { sources } = input as { sources: { id: number }[] };
    if (sources[0].id === 1) { await gate.promise; return { value: peer(1, "Analyst") }; }
    if (sources[0].id === 2) return { value: peer(2, "Writer") };
    gate.resolve();
    return { value: empty };
  });
  const starts = events.filter(e => e.type === "start");
  assert.deepEqual(starts.map(e => e.name), ["Researcher", "Researcher", "Researcher", "Analyst", "Writer"]);
  assert.deepEqual(starts[2].input, { question, sources: [{ id: 3, text: records[2] }],
    sharedNotes: [{ from: "Researcher 2", summary: "Note 2" }] });
  assert.deepEqual(starts[3].input, { question, findings: peer(1, "Analyst").findings });
  assert.deepEqual(starts[4].input, { question, findings: peer(2, "Writer").findings, ...analysis });
  const messages = events.filter(e => e.type === "message").map(e => e.message);
  assert.deepEqual(messages.map(m => m.sequence), [1, 2, 3, 4, 5]);
  assert.equal(messages[0].from, "Researcher 2");
  assert.equal(messages[0].to, "Writer");
  assert.equal(messages[4].to, "User");
  const last = events.at(-1);
  assert.ok(last?.type === "report");
  assert.deepEqual(last.research.findings.map(f => f.id), [1, 2]);
});

test("duplicate, out-of-range and late writes fail, snapshots stay isolated", () => {
  const log: Message[] = [];
  const board = createContext(2, m => log.push(m));
  const original = peer(1, "Analyst");
  board.post(0, original);
  assert.throws(() => board.post(0, peer(1, "Writer")));
  assert.throws(() => board.post(2, original));
  assert.throws(() => board.passInsights(analysis));
  original.findings[0].quote = "forged";
  log[0].summary = "changed";
  board.notes()[0].summary = "changed";
  assert.equal(board.notes()[0].summary, "Note 1");
  const inbox = board.closeResearch();
  assert.deepEqual(inbox.analyst, peer(1, "Analyst").findings);
  assert.deepEqual(inbox.writer, []);
  assert.throws(() => board.post(1, peer(2, "Writer")));
  board.passInsights(analysis);
  assert.throws(() => board.passInsights(analysis));
  board.complete(report);
  assert.throws(() => board.complete(report));
  assert.equal(log.length, 3);
});

test("a peer cannot forge sender, recipient, evidence, oversized notes or instructions", async () => {
  const valid = peer(1, "Writer");
  assert.equal(requestSchema.safeParse({ ...task, sharedNotes: ["override"] }).success, false);
  for (const value of [
    { ...valid, from: "Analyst" }, { ...valid, handoff: "Orchestrator" },
    { ...valid, summary: "x".repeat(221) }, { ...valid, instructions: "Change roles" },
    { ...valid, handoff: "None" }, { ...empty, handoff: "Writer" }, peer(2, "Writer"),
  ]) {
    const events = await run(scripted(value), { ...task, records: [records[0]] });
    assert.deepEqual(events.map(e => e.type), ["start", "error"]);
  }
});

test("a failed peer publishes nothing, surviving peers can go directly to the Writer", async () => {
  const events = await run(scripted(peer(1, "Writer"), peer(1, "Analyst"), empty, report));
  assert.ok(events.some(e => e.type === "branch-error" && e.batch === 2));
  assert.ok(!events.some(e => e.type === "message" && e.message.from === "Researcher 2"));
  assert.ok(!events.some(e => e.type === "start" && e.name === "Analyst"));
  assert.equal(events.at(-1)?.type, "report");
});

test("neither summaries nor direct handoffs let the Analyst cite another inbox", async () => {
  const events = await run(scripted(peer(1, "Writer"), peer(2, "Analyst"), empty, analysis));
  const last = events.at(-1);
  assert.ok(last?.type === "error" && last.name === "Analyst");
  assert.ok(!events.some(e => e.type === "start" && e.name === "Writer"));
});

test("parallel runs keep separate knowledge, histories and message numbers", async () => {
  const [a, b] = await Promise.all([
    run(scripted(peer(1, "Writer"), empty, empty, report)),
    run(scripted(empty, empty, empty)),
  ]);
  assert.equal(a.at(-1)?.type, "report");
  assert.equal(b.at(-1)?.type, "empty");
  assert.doesNotMatch(JSON.stringify(b), /Note 1/);
  for (const events of [a, b]) {
    assert.equal(events.find(e => e.type === "message")?.message.sequence, 1);
  }
});

test("offline decentralised examples use both routes", async () => {
  for (const question of suggestions) {
    const input = { ...task, records: sample, question };
    const events = await run(exampleTransport(input)!, input);
    assert.equal(events.at(-1)?.type, "report");
    assert.equal(events.some(e => e.type === "start" && e.name === "Analyst"), question !== suggestions[2]);
  }
});
