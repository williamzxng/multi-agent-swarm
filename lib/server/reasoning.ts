import { z } from "zod";
import { critiqueSchema, reportSchema, type Report, type Research } from "../contracts.ts";
import { analyst, critic, writer } from "./agents.ts";
import { reviewAudit } from "./evidence-audit.ts";
import { reviewParts } from "./review.ts";
import type { Calculation } from "./calculator.ts";

// One task per requested answer. Both peers see the source material, but
// receive different assignments and never see one another's first attempt.
export function assignments(fields: string[]) {
  return fields.length ? fields : ["Identify the evidence", "Test the main conclusion", "Explain limitations"];
}

export const independentAnalyst = {
  ...analyst,
  role: "Solve each requested result independently, working backwards from its constraints.",
  systemPrompt: writer.systemPrompt + `
For each task identify which records establish the claim, what would rule it
out and what is still uncertain. Present the resulting evidence concisely.`,
  outputSchema: reportSchema,
};

export const analystMethod = `Break the request into the given tasks. For each output identify
its prerequisites and governing rule. Work backwards to the raw inputs.
Check competing choices by elimination and enforce global constraints across
fields. Trace each link to its endpoint. Check totals by conservation or an
inverse calculation. Cite the records needed to rule out alternatives.`;

export const writerMethod = `Build the result forwards from the original observations.
Apply valid changes once, in order. Recheck the final state against all
constraints. Give a concise explanation of the result for each task.`;

export const solutionRules = `Cite each operand in its own field, including billing and rounding rules.
Identify the stage and units of EACH output before computing it. Apply all
approved modifications in force at that stage, even to intermediate results.
For percentages give a rate per hundred. Use one unit for clock times. The
duration tool accepts record IDs only for literal [start,end) intervals.
Use all required citations for a conclusion, including indirect evidence.
Keep references local to each claim. Do not add citation markers to prose.`;

export type Candidate = { report: Report; calculations: Calculation[] };
export type Pair = { Analyst: Candidate; Writer: Candidate };
export const arbiter = {
  ...critic,
  outputSchema: critiqueSchema.extend({ selected: z.enum(["Analyst","Writer"]) }),
};

// Compare final values after bounded server arithmetic. A matching value
// alone does not establish that the explanation or citations are correct.
export function differences(pair: Pair, fields: string[]) {
  const changed: string[] = [], citations: string[] = [];
  for (const key of fields) {
    const section = (r:Report) => r.sections.find(s=>s.heading===key);
    const a = section(pair.Analyst.report), b = section(pair.Writer.report);
    const value = (text:string) => text.slice(key.length+1).split(". ")[0].trim();
    if (!a || !b || value(a.text)!==value(b.text)) changed.push(key);
    if (!a || !b || a.references.length!==b.references.length ||
        !a.references.every(id=>b.references.includes(id))) citations.push(key);
  }
  return { changed, citations };
}

// A numeric match suggests a possible citation gap. It cannot establish
// relevance by itself, so show the evidence to the Critic, never auto-cite.
export function operandGaps(pair:Pair, findings:Research["findings"]) {
  const numbers = (s:string):string[] => s.match(/\b[0-9]+(?:\.[0-9]+)?\b/g) ?? [];
  return (["Analyst","Writer"] as const).flatMap(name=>{
    const {report,calculations} = pair[name];
    const peer = pair[name==="Writer"?"Analyst":"Writer"].report;
    if (calculations.length!==report.sections.length) return [];
    return report.sections.flatMap((s,i)=>{
      const other = peer.sections.find(t=>t.heading===s.heading);
      const {formula,result} = calculations[i];
      if (!other || !s.text.startsWith(s.heading+"="+result+". ") || /duration|members/i.test(formula)) return [];
      return [...new Set(numbers(formula))].flatMap(operand=>{
        const sources = findings.filter(f=>numbers(f.quote).includes(operand));
        const id = sources[0]?.id;
        return sources.length===1 && !s.references.includes(id) && other.references.includes(id)
          ? [{name,field:s.heading,operand,id}] : [];
      });
    });
  });
}

// Select one coherent, validated result. Mixing individual fields from
// different answers can break a dependency or combine incompatible plans.
export function arbitration(pair: Pair, findings: Research["findings"]) {
  const audit = (item:Candidate) => reviewAudit(reviewParts(item.report,findings));
  const a = audit(pair.Analyst), w = audit(pair.Writer);
  // The named case uses a single strict verdict schema. Free-form reports
  // can have different lengths, so bind each branch to its own part count.
  const sameSize = pair.Analyst.report.sections.length === pair.Writer.report.sections.length;
  // Require an evidence-based comparison before choosing when the
  // proposed answers differ. Keep free-form user text out of schema keys.
  const headings = pair.Analyst.report.sections.map(s=>s.heading);
  const named = headings.every((h,i)=>pair.Analyst.report.sections[i].text.startsWith(h+"="));
  const conflicts = named ? differences(pair,headings).changed : [];
  const comparison = conflicts.length ? {
    comparison:z.array(z.string().min(1).max(200)).length(conflicts.length),
  } : {};
  const selection = sameSize
    ? z.strictObject({ ...comparison, selected: z.enum(["Analyst","Writer"]), verdicts: a.selection })
    : z.strictObject({ choice:z.union([z.strictObject({ Analyst:a.selection }), z.strictObject({ Writer:w.selection })]) });
  function render(raw: unknown) {
    const decision = selection.parse(raw);
    if ("choice" in decision) {
      return "Analyst" in decision.choice
        ? {selected:"Analyst",...a.render(decision.choice.Analyst)}
        : {selected:"Writer",...w.render(decision.choice.Writer)};
    }
    const review = decision.selected === "Analyst" ? a : w;
    return { selected:decision.selected, ...review.render(decision.verdicts) };
  }
  const prompt = `Two isolated agents solved the same request. Independently check
the supplied sources, calculations and governing rules. Examine changed
values and differences in citations first. For each changed field, give one
brief comparison in order identifying the decisive source and the requested
stage or unit. Resolve scope from the full question before interpreting
a field label. Check which changes are already in force at each intermediate
step. Two wrong intermediate values can still give the right final answer.
Check every original operand has a cited source, including inputs omitted
from one draft. Check possibleGaps against source meaning. A number match
alone is not proof. Prefer complete, relevant support. Agreement is not proof.
Select ONE entire draft, then audit that draft in order. Part 0 is the title
and summary, part 1 the first section and so on. If both drafts are flawed,
select the stronger one and request specific corrections to it.
` + a.prompt;
  return { selection, render, prompt };
}

// Repeat only the values actually resolved by the server. This keeps a
// summary of starting inputs from contradicting a computed conclusion.
export function resultSummary(report:Report) {
  const answers = report.sections.map(s=>s.text.split(". ")[0]);
  const text = answers.map(a=>a.replace("=", " — ")).join(" · ");
  if (text.length<=700 && answers.every((a,i)=>a.startsWith(report.sections[i].heading+"="))) {
    report.summary = {text, references:[...new Set(report.sections.flatMap(s=>s.references))]};
  }
}
