import { calculate } from "./calculator.ts";
import { reportSchema } from "../contracts.ts";

// Diagnostic only. No repair, score change, second generation or retention
// of rejected text. The grouped Single route has no cross-field dependencies.
export function diagnoseFormulas(value: unknown) {
  if (!value || typeof value!=="object" || !("report" in value)) return [];
  const parsed=reportSchema.safeParse(value.report);
  if (!parsed.success) return [];
  const causes = new Set<string>();
  for (const section of parsed.data.sections) {
    for (const [,formula] of section.text.matchAll(/\{\{([^{}]+)\}\}/g)) {
      try { calculate(formula); }
      catch (error) {
        const message=error instanceof Error ? error.message : "";
        if (/[<>?]|&&|==/.test(formula)) causes.add("Comparison in an arithmetic expression");
        else if (/[=:]/.test(formula)) causes.add("Assignment or label in an expression");
        else if (/[×÷−]/.test(formula)) causes.add("Unsupported mathematical symbol");
        else if (/%/.test(formula)) causes.add("Literal percent sign");
        else if (/Unclosed/.test(message)) causes.add("Unbalanced parentheses");
        else if (/Division by zero/.test(message)) causes.add("Division by zero");
        else if (/Invalid function/.test(message)) causes.add("Unsupported function or arguments");
        else if (/Expression too long/.test(message)) causes.add("Expression too long");
        else if (/[a-z]/i.test(formula.replace(/[a-z]+\s*\(/gi,"("))) causes.add("Text or variable inside a numeric formula");
        else causes.add("Other invalid arithmetic");
      }
    }
  }
  return [...causes];
}
