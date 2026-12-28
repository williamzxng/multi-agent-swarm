import test from "node:test";
import assert from "node:assert/strict";
import { readStream } from "../lib/read-stream.ts";
import type { RunEvent } from "../lib/contracts.ts";

const task = { question: "What changed?", records: ["Café reviews"] };
const message = '{"type":"start","name":"Researcher","input":{"question":"Café"},"model":"test"}\n';

function response(text: string) {
  const bytes = new TextEncoder().encode(text);
  return new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  }));
}

test("the chat reads NDJSON across partial lines and split Unicode characters", async t => {
  t.mock.method(globalThis, "fetch", async () => response(message + '{"type":"empty"}\n'));
  const events: RunEvent[] = [];
  await readStream(task, new AbortController().signal, e => events.push(e));
  assert.deepEqual(events, [JSON.parse(message), { type: "empty" }]);
});

test("a truncated stream is a failure, never a finished report", async t => {
  t.mock.method(globalThis, "fetch", async () => response(message));
  await assert.rejects(readStream(task, new AbortController().signal, () => {}), /connection closed/);
});

test("a branch error does not interrupt the stream for the other researchers", async t => {
  const failure = JSON.stringify({ type: "branch-error", name: "Researcher", batch: 1, ms: 3, message: "Failed" });
  const done = JSON.stringify({ type: "error", name: "Researcher", message: "No evidence", ms: 5 });
  t.mock.method(globalThis, "fetch", async () => response(failure + "\n" + message + done + "\n"));
  const events: RunEvent[] = [];
  await readStream(task, new AbortController().signal, e => events.push(e));
  assert.deepEqual(events.map(e => e.type), ["branch-error", "start", "error"]);
});
