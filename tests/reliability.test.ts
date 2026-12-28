import assert from "node:assert/strict";
import test from "node:test";
import { measurements } from "../lib/server/tools/index.ts";
import { criticalPath } from "../lib/server/tools/schedule.ts";
import { resolveReport, reportIssue } from "../lib/server/report-checks.ts";
import { metricFormat, requestedFields, toReport } from "../lib/server/structured-report.ts";
import { evaluate } from "../lib/server/evaluate.ts";
import { challenges, evidenceCases } from "../lib/challenges.ts";
import { reportSchema } from "../lib/contracts.ts";
import type { Generate } from "../lib/server/openai.ts";

function table(records: string[]) {
  return records.map((quote, i) => ({ id: i + 1, quote }));
}

test("ledger tools recompute amounts, refunds, fee and citations with reordered sources", () => {
  const rows = table([
    "June retail · Final refunds · X5 10 credits.",
    "April retail · Batch Z · X5 300 credits.",
    "June retail · Batch Q · X5 110 credits, X6 700.",
    "June retail · Final void register · X6.",
    "June retail · Batch H · X5 110 credits, X9 45.",
  ]);
  const result = measurements("June retail ledger with 10% fee rounded down", rows);
  assert.deepEqual(
    result.map((r) => r.value),
    [2, 145, 130],
  );
  assert.deepEqual(result[1].references, [1, 3, 4, 5]);
  assert.deepEqual(measurements("May retail ledger", rows), []);
  assert.deepEqual(
    measurements("June retail ledger", [...rows, { id: 6, quote: "June retail · Batch D · X9 30." }]),
    [],
  );
});

test("changing a transfer affects both sites but ignores pending stock", () => {
  const metrics = measurements(
    "Monday inventory",
    table([
      "Monday · Vale opens with 99 units.",
      "Monday · Port opens with 9 units.",
      "Monday completed transfer T9 · 4 from Vale to Port.",
      "Monday pending transfer T3 · 7 from Vale to Port.",
    ]),
  );
  assert.deepEqual(
    metrics.map((m) => m.value),
    [95, 13],
  );
});

test("different signed versions, overlapping repeats and exclusions use record IDs", () => {
  const windows = measurements(
    "production cluster P minutes",
    table([
      "P production · signed X v5 · [2,10) and [4,7).",
      "P production · signed X v1 · [2,26).",
      "P production · signed Y v4 · [6,11).",
    ]),
  );
  assert.deepEqual(
    windows.map((w) => w.value),
    [9, 4],
  );
  assert.deepEqual(windows[1].references, [1, 3]);
  const members = measurements(
    "Production Z2 lists after removing internal IDs.",
    table([
      "Z2 production · one · 6 9 9 22 8.",
      "Z2 production · internal IDs · 6 20.",
      "Z2 production · two · 6 8 17.",
    ]),
  );
  assert.deepEqual(
    members.map((w) => w.value),
    [5, 2, 4, 1],
  );
  assert.match(members.at(-1)!.method, /include 8\./);
});

test("critical path handles a new graph and declines cycles", () => {
  const jobs = new Map([
    ["build", { minutes: 9, after: [] }],
    ["test", { minutes: 2, after: [] }],
    ["release", { minutes: 4, after: ["test", "build"] }],
  ]);
  assert.equal(criticalPath(jobs)?.find((j) => j.name === "test")?.slack, 7);
  jobs.set("build", { minutes: 9, after: ["release"] });
  assert.equal(criticalPath(jobs), undefined);
});

test("computed methods and citations still resolve with reversed source numbering", () => {
  for (const s of [...challenges, ...evidenceCases]) {
    const rows = table([...s.records].reverse());
    const metrics = measurements(s.question, rows);
    for (const fact of s.facts) {
      const [field, expected] = fact.label.split("=");
      const metric = metrics.find(
        (m) =>
          String(m.value) === expected &&
          fact.sources.every((id) => m.references.includes(rows.length + 1 - id)),
      );
      assert.ok(metric, s.id + " " + field);
      const draft = metricFormat(metrics).render({
        title: "Test",
        results: [{ field, measurement: metric.key }],
      });
      const report = resolveReport(reportSchema.parse(draft), rows, []);
      assert.ok(report.sections[0].text.startsWith(fact.label + "."));
    }
  }
});

test("a changed pinned version changes the endpoint without using newer unrelated records", () => {
  const s = evidenceCases[2];
  const updated = s.records.map((r) =>
    r.replace("Iris v3 uses texture Oak v2", "Iris v3 uses texture Pine v5"),
  );
  const first = measurements(s.question, table(updated)).find((m) => m.key.startsWith("Dawn "))!;
  assert.equal(first.value, "ADA");
  assert.deepEqual(first.references, [1, 3, 8, 12]);
});

test("a category with commas is not evaluated as arithmetic and errors remain distinguishable", () => {
  const summary = { text: "Two groups.", references: [1] };
  const r = toReport({
    title: "Labels",
    summary,
    results: [{ field: "Label", formulaOrCategory: "X, Y", method: "Two groups.", references: [1] }],
  });
  assert.equal(resolveReport(r, [], []).sections[0].text, "Label=X, Y. Two groups.");
  assert.notEqual(reportIssue(Error("Conflicting fields")), reportIssue(Error("Uncited source")));
  assert.throws(() =>
    metricFormat([{ key: "Balance", value: 5, method: "Total", references: [1] }]).render({
      title: "Test",
      results: [{ field: "Balance", measurement: "made up" }],
    }),
  );
});

test("Analyst invalid_response recovery uses verified rows, records unknown cost and never retries denials", async () => {
  const s = challenges[4];
  for (const status of [400, 403]) {
    let attempts = 0;
    const generate: Generate = async (agent, input) => {
      if (agent.name === "Orchestrator")
        return { value: { route: "analysis", assignments: [{ focus: "Inventory", sourceIds: [1] }] } };
      if (agent.name === "Researcher") return { value: { findings: [] } };
      if (agent.name === "Analyst") {
        attempts++;
        throw Object.assign(Error("private"), { status, code: "invalid_response" });
      }
      const { measurements: metrics } = input as { measurements: ReturnType<typeof measurements> };
      const sections = metrics.map((m) => ({
        heading: m.key,
        text: m.key + " " + m.value,
        references: m.references,
      }));
      return { value: { title: "Inventory", sections, summary: { text: "Inventory", references: [1] } } };
    };
    const r = await evaluate(s, "swarm", generate, new AbortController().signal);
    assert.equal(r.outcome, status === 400 ? "report" : "error");
    assert.equal(r.recoveries?.length ?? 0, status === 400 ? 1 : 0);
    assert.equal(attempts, 1);
    assert.equal(r.usd, null);
    assert.doesNotMatch(JSON.stringify(r), /private/);
  }
});

test("named outputs bind to requested keys, never to free text or a second set of values", () => {
  const metrics = measurements("Monday inventory", table(["Monday · Port opens with 20 units."]));
  const { render } = metricFormat(metrics, requestedFields("Return fields: Closing."));
  const result = render({ title: "Stock", results: { Closing: metrics[0].key } });
  assert.match(result.summary.text, /20/);
  assert.equal(result.sections[0].heading, "Closing");
  assert.throws(() => render({ title: "Stock", results: { Different: "Port closing usable balance" } }));
  assert.throws(() => render({ title: "Stock", summary: "Closing=9", results: { Closing: metrics[0].key } }));
  assert.deepEqual(requestedFields("Fields: constructor, X."), []);
  for (const s of [...challenges, ...evidenceCases]) assert.equal(requestedFields(s.question).length, 3);
});

test("a failed arithmetic rewrite retains the previous draft and its unresolved review", async () => {
  const { runPipeline } = await import("../lib/server/pipeline.ts");
  const events: import("../lib/contracts.ts").RunEvent[] = [];
  const point = { text: "Units=32", references: [1] };
  const draft = { title: "Stock", summary: point, sections: [{ heading: "Units", ...point }] };
  const review = {
    checks: [0, 1].map((part) => ({
      part,
      references: [1],
      verdict: "revise",
      reason: '[1] "30 units" This count differs from the draft.',
    })),
  };
  const outputs = [
    { handoff: "Writer", summary: "Stock count", findings: [{ id: 1, quote: "30 units" }] },
    draft,
    review,
    { ...draft, summary: { text: "Units={{30/0}}", references: [1] } },
  ];
  await runPipeline(
    { mode: "reviewed", records: ["30 units"], question: "Check units" },
    {
      emit: (e) => events.push(e),
      signal: new AbortController().signal,
      generate: async () => ({ value: outputs.shift() }),
    },
  );
  assert.ok(events.some((e) => e.type === "branch-error" && e.name === "Writer"));
  const last = events.at(-1);
  assert.ok(last?.type === "draft" && last.disputed);
  assert.equal(last.report.summary.text, "Units=32");
});
