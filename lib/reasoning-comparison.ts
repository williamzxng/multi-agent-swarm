import { chooseRoute } from "./routing.ts";
import { scale } from "./scale.ts";
import type { EvaluationResult } from "./server/evaluate.ts";

// Run Auto and the route it did not choose. This measures both actual
// routes once per question, alternating which one is scheduled first.
export function pairedSchedule(cases = scale) {
  return cases.flatMap((scenario, i) => {
    const route = chooseRoute(scenario.question, scenario.records.length).mode;
    const order = i % 2 ? ["reviewed", "single"] as const : ["single", "reviewed"] as const;
    return order.map(mode => ({ scenario, system: mode === route ? "auto" as const : mode }));
  });
}

// For comparisons only. Use the original rows for spend and progress.
export function asRoutes(rows: EvaluationResult[]): EvaluationResult[] {
  return rows.flatMap(row => row.system === "auto" && row.decision
    ? [row, { ...row, system: row.decision.mode }] : [row]);
}
