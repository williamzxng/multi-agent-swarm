import type { Partition } from "./partitions.ts";
import type { RoutingDecision } from "./routing.ts";
import { z } from "zod";
import { limits, modes, roles, type Name } from "./data.ts";

const text = (max: number) => z.string().trim().min(1).max(max);
const id = z.number().int().min(1).max(limits.records);
// The supervisor can choose work, never permissions, prompts or arbitrary edges.
export const planSchema = z.strictObject({
  route: z.enum(["direct", "analysis"]),
  assignments: z.array(z.strictObject({
    focus: text(180),
    sourceIds: z.array(id).max(6),
  })).min(1).max(3),
});
export type Plan = z.infer<typeof planSchema>;
export type Assignment = { focus: string; tool: "read" | "search"; sourceIds: number[] };
export type Delegation = {
  assignments: Assignment[];
  route: Plan["route"];
  dependencies: Record<string, string[]>;
};

export const researchSchema = z.strictObject({
  findings: z.array(z.strictObject({ id, quote: text(limits.record) })).max(6),
});
// Only decentralised Researchers choose their own recipient. The server
// supplies the author and sequence number, so a peer cannot impersonate one.
export const peerSchema = researchSchema.extend({
  summary: text(220),
  handoff: z.enum(["Analyst", "Writer", "None"]),
});
export type PeerResearch = z.infer<typeof peerSchema>;
export type Message = {
  sequence: number;
  from: string;
  to: "Analyst" | "Writer" | "None" | "User" | "Critic";
  summary: string;
  sourceIds: number[];
};

const point = z.strictObject({
  text: text(700),
  references: z.array(id).min(1).max(limits.records),
});
export const analysisSchema = z.strictObject({
  insights: z.array(point.extend({ references: z.array(id).min(1).max(limits.records) })).min(1).max(5),
});
export const reportSchema = z.strictObject({
  title: text(120),
  summary: point,
  sections: z.array(point.extend({ heading: text(100) })).min(1).max(4),
});

// Part 0 covers the title and summary. Sections are numbered from 1.
export const critiqueSchema = z.strictObject({
  checks: z.array(z.strictObject({
    part: z.number().int().min(0).max(4),
    references: z.array(id).min(1).max(limits.records),
    verdict: z.enum(["supported", "revise"]),
    reason: text(360),
  })).min(2).max(5),
});
export type Critique = z.infer<typeof critiqueSchema>;
const revisionSchema = z.strictObject({
  draft: reportSchema,
  priorReview: critiqueSchema.optional(),
  findings: z.array(researchSchema.shape.findings.element).min(1).max(limits.records),
  note: text(500),
});
export type Revision = z.infer<typeof revisionSchema>;

export const requestSchema = z.strictObject({
  question: text(limits.question),
  mode: z.enum(modes).optional(),
  records: z.array(text(limits.record)).min(1).max(limits.records),
  revision: revisionSchema.optional(),
  focus: z.partialRecord(z.enum(Object.keys(roles) as Name[]), z.boolean()).optional(),
}).refine(t => !t.revision || t.mode === "reviewed");

export type Task = z.infer<typeof requestSchema>;
export type Research = z.infer<typeof researchSchema>;
export type Analysis = z.infer<typeof analysisSchema>;
export type Report = z.infer<typeof reportSchema>;
// A plan carries a bounded calculation, never executable code.
export const ruleSchema = z.strictObject({
  expression: text(390),
  method: text(240).regex(/^[^={}]+$/),
});
export type CalculationRule = z.infer<typeof ruleSchema>;
export type Output = CalculationRule | { report: Report | null } | Plan | Research | PeerResearch | Analysis | Report | Critique;
export type Usage = { input: number; output: number; cached?: number; cacheWrite?: number };

export type Timing = { planningMs?: number; researchMs: number; totalMs: number };

// Batch numbers distinguish separate instances of the same Researcher role.
type Step = { name: Name; batch?: number; round?: number };
type Completed = Step & { recovery?: string; ms: number; usage?: Usage; calculations?: { formula: string; result: number }[]; retries?: number };
export type CrossCheck = {
  selected: "Writer" | "Analyst";
  candidates: 1 | 2;
  changed: string[];
  citations: string[];
};
export type RunEvent = { atMs?: number } & (
  | (Step & { type: "start"; input: unknown; model: string; focused?: boolean })
  | (Completed & { type: "finish"; output: Output })
  | (Completed & { type: "branch-error"; message: string; candidate?: boolean })
  | (Completed & { type: "error"; message: string })
  | { type: "cross-check"; check: CrossCheck }
  | { type: "partitions"; jobs:Partition[]; sharedRule?: boolean }
  | { type: "routing"; decision: RoutingDecision }
  | { type: "delegation"; plan: Delegation }
  | { type: "message"; message: Message }
  | { type: "empty" }
  | { type: "draft"; report: Report; research: Research; timing: Timing; critique: Critique; disputed: boolean }
  | { type: "report"; report: Report; research: Research; timing: Timing });
