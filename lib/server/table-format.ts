import { z } from "zod";
import { ruleSchema } from "../contracts.ts";
import { applyRule, validateRule, type CalculationTable } from "./shared-calculation.ts";
import { mergeAnswers } from "./parallel-answers.ts";

// One field per assigned row. Single receives the full table. A parallel
// worker gets exactly one row. Neither model chooses its own source IDs.
export function tableFormat(table: CalculationTable) {
  const { rows, input } = table;
  const fields = Object.fromEntries(rows.map(r => [r.field, ruleSchema]));
  const selection = z.strictObject({ results: z.strictObject(fields) });
  const payload = {
    ...input,
    rows: rows.map(({field,math}) => ({
      field, values: Object.fromEntries(math.inputs.map(i => [i.symbol,i.value])),
    })),
  };
  function render(raw: unknown) {
    const { results } = selection.parse(raw);
    const answers = rows.map(row => {
      const rule = results[row.field];
      validateRule(rule, input, row.math);
      return applyRule(rule, input, row);
    });
    return {
      report: mergeAnswers(answers.map(a => a.report))!,
      calculations: answers.flatMap(a => a.calculations),
    };
  }
  return {selection, payload, render};
}
