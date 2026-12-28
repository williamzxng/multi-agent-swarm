import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { challenges, evidenceCases } from "../lib/challenges.ts";
import { challengeSystems, gradeAnswer, gradeFields, totals, type Result } from "../lib/evals.ts";

for (const [suite, scenarios] of [
  ["quantitative", challenges],
  ["evidence", evidenceCases],
] as const) {
  test("regrade all saved " + suite + " workflows with the original questions and rotation", () => {
    for (const version of ["after", "reliability"]) {
      const path = new URL("../eval-results/" + version + "-" + suite + ".json", import.meta.url);
      const { results, total }: { results: Result[]; total: unknown } = JSON.parse(
        readFileSync(path, "utf8"),
      );
      assert.equal(results.length, scenarios.length * challengeSystems.length);
      assert.deepEqual(totals(results), total);
      for (const [index, row] of results.entries()) {
        const number = Math.floor(index / challengeSystems.length);
        const scenario = scenarios[number];
        assert.equal(row.id, scenario.id);
        assert.equal(row.system, challengeSystems[(number + index) % challengeSystems.length]);
        assert.equal(row.model, "gpt-5.4-mini");
        assert.deepEqual(row.fields, gradeFields(scenario, row.outcome === "error" ? undefined : row.report));
        if (row.outcome === "error") assert.ok(row.issues.length);
        else assert.deepEqual(row.issues, gradeAnswer(scenario, row.report));
      }
    }
  });
}
