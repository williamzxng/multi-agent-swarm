import { reportSchema, type Report } from "../contracts.ts";
import { calculate, type Calculation, type Evidence } from "./calculator.ts";

// Reject contradictory explicit assignments instead of silently choosing
// whichever paragraph came first. This is not a general fact checker.
export function consistent(report: Report) {
  const fields = new Map<string, string>();
  for (const text of [report.title, report.summary.text, ...report.sections.flatMap(s => [s.heading, s.text])]) {
    for (const [, key, value] of text.matchAll(/\b([a-z][\w-]*)\s*=\s*(-?\d+(?:\.\d+)?%?|[a-z][\w-]*)/gi)) {
      const name = key.toLowerCase();
      const normal = Number.isFinite(+value) ? String(+value) : value.toLowerCase();
      if (fields.has(name) && fields.get(name) !== normal) return false;
      fields.set(name, normal);
    }
  }
  return true;
}

export function resolveReport(report: Report, evidence: Evidence[], log: Calculation[]) {
  const resolved = structuredClone(report);
  const prior = new Map<string, { result: number; references: number[] }>();
  for (const part of [resolved.summary, ...resolved.sections]) {
    part.text = part.text.replace(/\{\{([^{}]+)\}\}/g, (_, formula: string) => {
      if (log.length >= 20) throw Error("Too many calculations");
      // Only an already calculated number can cross a field boundary.
      // Inherit its provenance, and reject forward references and cycles.
      formula = formula.replace(/\$([a-zA-Z][a-zA-Z0-9_]*)/g, (_, key: string) => {
        const source = prior.get(key);
        if (!source) throw Error("Missing numeric dependency");
        part.references = [...new Set([...part.references, ...source.references])];
        return "(" + source.result + ")";
      });
      const result = calculate(formula, evidence.filter(f => part.references.includes(f.id)));
      if ("heading" in part && typeof part.heading === "string" &&
          part.text.startsWith(part.heading + "={{") && !prior.has(part.heading)) {
        prior.set(part.heading, { result, references: part.references });
      }
      log.push({ formula, result });
      return String(result);
    });
  }
  for (const text of [resolved.title, resolved.summary.text, ...resolved.sections.flatMap(s => [s.heading, s.text])]) {
    if (/\{\{|\}\}/.test(text)) throw Error("Incomplete expression");
  }
  if (!consistent(resolved)) throw Error("Conflicting fields");
  return reportSchema.parse(resolved);
}

// Distinguish failures without returning stack traces or model content.
export function reportIssue(error: unknown) {
  const reason = error instanceof Error ? error.message : "";
  if (reason === "No common rule") return "A single calculation could not be derived for these groups.";
  if (reason === "Expected integer") return "The rule returned a fraction for a whole-number result.";
  if (reason === "Unknown or uncited input") return "A calculation used an unknown or uncited variable.";
  if (reason === "Unsupported operand") return "The formula contains a number outside the supplied values or allowed conversions.";
  if (reason === "Unexpected assignment") return "The result contains an unexpected field assignment.";
  if (reason === "Missing input") return "The formula must use a supplied variable.";
  if (reason === "Too many conditions") return "A decision can contain at most four comparisons.";
  if (reason === "Malformed decision") return "The decision needs a condition and two distinct result labels.";
  if (reason === "Malformed comparison") return "The decision contains an invalid comparison.";
  if (reason === "Unclosed group" || reason === "Unclosed function") return "A calculation contained an invalid expression with unmatched parentheses.";
  if (reason === "Conflicting fields") return "The report gives different values for the same field.";
  if (reason === "Uncited source") return "A calculation used a record outside its citations.";
  if (/^Invalid source|^Expected (a list|intervals)/.test(reason)) return "A calculation selected incompatible sources.";
  if (/^Division by zero|^Invalid result/.test(reason)) return "The formula did not produce a single finite result.";
  if (error instanceof Error && error.name === "ZodError") return "The rendered report exceeded its format limits.";
  return "A calculation contained an invalid expression.";
}
