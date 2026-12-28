import { setTimeout as delay } from "node:timers/promises";
import { chooseRoute } from "../routing.ts";
import { sample, suggestions } from "../data.ts";
import type { Report, Task } from "../contracts.ts";
import type { Generate } from "./openai.ts";

// Handwritten examples let learners inspect the same pipeline without API calls.
const reports: Report[] = [
  {
    title: "Make it easier to invite a teammate",
    summary: { text: "Test a visible Invite button on the board before adding more export options.", references: [3, 4] },
    sections: [
      { heading: "Put Invite where people look", text: "Six of eight participants looked on the board, while the control lived in workspace settings. Try moving it and measure completed invitations.", references: [3] },
      { heading: "Check the link lifetime", text: "Expired links accounted for 31 support tickets, compared with nine requests for more export formats. Test whether a longer window reduces support requests.", references: [4] },
    ],
  },
  {
    title: "Invitations are a common sticking point",
    summary: { text: "Of 60 departing trial users, 24 cited trouble inviting teammates and 12 cited price. The survey leaves other reasons open.", references: [1] },
    sections: [
      { heading: "Where users get stuck", text: "Six of eight study participants expected to find Invite on the board. The control was hidden in workspace settings.", references: [3] },
      { heading: "What retention tells us", text: "Monthly return rates were 54% for people who invited a teammate and 22% for those who didn’t. Because users chose whether to invite, the gap alone cannot establish cause.", references: [5] },
    ],
  },
  {
    title: "Live comments stand out",
    summary: { text: "Live comments led the survey with 46 of 70 votes. They also reached 72% of active teams last week.", references: [6, 8] },
    sections: [
      { heading: "A shorter review cycle", text: "One design lead credited live comments with reducing weekly review meetings from two to one. That experience helps explain the appeal, though it represents one team.", references: [7] },
      { heading: "Exports still matter", text: "Fast exports placed second with 15 votes, and 38% of active teams exported a board last week.", references: [6, 8] },
    ],
  },
];

export function exampleTransport(task: Task): Generate | null {
  if (task.revision) return null;
  const mode = task.mode === "auto" ? chooseRoute(task.question,task.records.length).mode : task.mode;
  const report = reports[suggestions.indexOf(task.question)];
  if (!report || JSON.stringify(task.records) !== JSON.stringify(sample)) return null;
  const insights = [report.summary, ...report.sections.map(({ text, references }) => ({ text, references }))];
  const ids = new Set(insights.flatMap(i => i.references));
  const findings = Array.from(ids, id => ({ id, quote: sample[id - 1] }));

  const plan = task.question === suggestions[2]
    ? { route: "direct", assignments: [{ focus: "Live comments and exports", sourceIds: [6, 7, 8] }] }
    : { route: "analysis", assignments: [
        { focus: "Exit feedback and onboarding", sourceIds: [1, 2] },
        { focus: "Invitation issues and retention", sourceIds: [3, 4, 5] },
      ] };

  // The sample churn question demonstrates an unsupported causal claim and correction.
  const demonstrate = mode === "reviewed" && task.question === suggestions[1] && !task.revision;
  let corrected = false;
  return async ({ name }, input, signal) => {
    await delay(750, undefined, { signal });
    const { sources = [] } = input as { sources?: { id: number }[] };
    const assigned = findings.filter(f => sources.some(s => s.id === f.id));
    if (mode === "single") return { value: { report }, usage:{ input:0, output:0 } };
    if (mode === "reviewed" && name === "Writer") {
      corrected = "issues" in (input as object);
      const value = demonstrate && !corrected ? { ...report, sections: [
        report.sections[0], { ...report.sections[1], text: "Inviting a teammate caused users to return more often." },
      ] } : report;
      return { value, usage: { input: 0, output: 0 } };
    }
    if (name === "Critic") {
      const checks = [report.summary, ...report.sections].map(({ references }, part) => {
        const issue = demonstrate && !corrected && part === 2;
        return { part, references, verdict: issue ? "revise" : "supported",
          reason: issue ? '[5] "Users chose whether to invite" Self-selection cannot establish causation. Report the association.'
            : "The cited passages support this wording." };
      });
      return { value: { checks }, usage: { input: 0, output: 0 } };
    }
    if ((task.mode === "decentralised" || mode === "reviewed") && name === "Researcher") {
      const handoff = !assigned.length ? "None" : plan.route === "direct" ? "Writer" : "Analyst";
      const summary = assigned.map(f => f.quote.split(" · ").at(-1)).join(" ").slice(0, 220);
      return { value: { findings: assigned, handoff, summary: summary || "No relevant evidence." },
        usage: { input: 0, output: 0 } };
    }
    const value = { Orchestrator: plan, Researcher: { findings: assigned }, Analyst: { insights }, Writer: report }[name];
    return { value, usage: { input: 0, output: 0 } };
  };
}
