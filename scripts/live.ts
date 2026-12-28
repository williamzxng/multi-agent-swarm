// Optional smoke test. Uses only fictional data and costs up to eight API calls.
import { POST } from "../app/api/swarm/route.ts";
import type { RunEvent } from "../lib/contracts.ts";
import { usageRows } from "../lib/cost.ts";
import { sample, suggestions } from "../lib/data.ts";

if (!process.env.OPENAI_API_KEY?.trim()) {
  console.error("Set OPENAI_API_KEY in .env.local first.");
  process.exit(1);
}

const response = await POST(new Request("http://localhost/api/swarm", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ question: suggestions[1], records: sample, mode: "reviewed" }),
}));
const events: RunEvent[] = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
for (const event of events) {
  if (event.type === "message") console.log(event.message);
  if (event.type === "finish") console.log(event.name, event.batch ?? "", event.ms + "ms", event.usage);
  if (event.type === "error" || event.type === "branch-error") console.error(event.name, event.batch ?? "", event.message);
  if (event.type === "draft") console.log(event.timing, event.report.title, event.critique.checks);
}
console.table(usageRows(events));
const last = events.at(-1);
if (last?.type !== "draft" || events.some(e => e.type === "branch-error")) {
  console.error("The run did not produce a complete reviewed draft.");
  process.exitCode = 1;
} else {
  console.log(last.disputed ? "Unresolved feedback. Review the flagged claims." : "Awaiting human approval.");
}
