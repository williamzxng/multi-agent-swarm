import type { Result, Scenario } from "./evals.ts";

// Secondary sensitivity check, kept separate from the original scorer.
// A named report has one exact assignment per section. A sentence about
// "the order is 150 copies" may refer to an input, not the Order field.
export function structuredPass(scenario:Scenario, row:Result) {
  const report = row.report;
  if (row.id !== scenario.id || row.outcome !== "report" || !report ||
      report.sections.length !== scenario.facts.length) return false;
  const parts = [report.summary,...report.sections];
  if (parts.some(p => new Set(p.references).size !== p.references.length ||
      p.references.some(id=>!scenario.records[id-1]))) return false;
  return scenario.facts.every(fact => {
    const [key] = fact.label.split("=");
    const sections = report.sections.filter(part => part.heading === key);
    if (sections.length !== 1) return false;
    const [section] = sections;
    if (!section.text.startsWith(fact.label + ". ") ||
        !fact.sources.every(id=>section.references.includes(id))) return false;
    // Reject explicit conflicting assignments elsewhere in the report.
    const assignments = new RegExp("\\b"+key+"\\s*=\\s*[^\\s,;]+","gi");
    return [report.title,...parts.map(p=>p.text)].every(text =>
      (text.match(assignments) ?? []).every(value=>fact.pattern.test(value)));
  });
}
