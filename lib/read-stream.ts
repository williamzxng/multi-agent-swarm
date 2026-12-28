import type { RunEvent, Task } from "./contracts.ts";

export async function readStream(task: Task, signal: AbortSignal, receive: (event: RunEvent) => void) {
  const response = await fetch("/api/swarm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task),
    signal,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || "The server could not start this run.");
  }
  if (!response.body) throw new Error("No response stream was received.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) throw new Error("The connection closed before the report was ready.");
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) {
      const event: RunEvent = JSON.parse(line);
      receive(event);
      if (event.type === "error" || event.type === "empty" || event.type === "report" || event.type === "draft") return;
    }
  }
}
