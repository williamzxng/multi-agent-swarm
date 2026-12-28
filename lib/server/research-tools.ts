import type { Delegation, Plan, Research } from "../contracts.ts";

// Adapted from rag-chatbot/lib/cosine-search.ts. For 16 local records we can
// compare word counts directly, without a database or another paid API call.
function words(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function searchRecords(query: string, records: string[]) {
  const terms = words(query);
  const documents = records.map(words);
  const vocabulary = [...new Set([terms, ...documents].flat())];
  function vector(tokens: string[]) {
    const counts = new Map<string, number>();
    for (const word of tokens) counts.set(word, (counts.get(word) ?? 0) + 1);
    const length = Math.hypot(...counts.values()) || 1;
    return vocabulary.map(term => (counts.get(term) ?? 0) / length);
  }
  const question = vector(terms);
  return documents.map((tokens, index) => ({
    id: index + 1,
    score: vector(tokens).reduce((sum, value, i) => sum + value * question[i], 0),
  })).sort((a, b) => b.score - a.score).slice(0, 6).map(hit => hit.id);
}

export function validPlan(plan: Plan, count: number) {
  return plan.assignments.every(({ sourceIds }) =>
    new Set(sourceIds).size === sourceIds.length && sourceIds.every(id => id <= count));
}

export function delegate(plan: Plan, records: string[], coverAll = false): Delegation {
  const assignments = plan.assignments.map(({ focus, sourceIds }) => sourceIds.length
    ? { focus, tool: "read" as const, sourceIds }
    : { focus, tool: "search" as const, sourceIds: searchRecords(focus, records) });
  // For broad tasks, fill gaps in the model's source selection. Keep
  // the original focus areas, with at most three workers and six IDs each.
  if (coverAll) {
    const seen = new Set<number>();
    for (const job of assignments) {
      job.sourceIds = job.sourceIds.filter(id => {
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    }
    for (let id = 1; id <= records.length; id++) {
      if (seen.has(id)) continue;
      const smallest = assignments.reduce((a,b) => a.sourceIds.length <= b.sourceIds.length ? a : b);
      if (smallest.sourceIds.length < 6) smallest.sourceIds.push(id);
      else assignments.push({ focus: "Additional dependencies and exceptions", sourceIds: [id], tool: "read" });
    }
    for (let i = assignments.length - 1; i >= 0; i--) {
      if (!assignments[i].sourceIds.length) assignments.splice(i, 1);
    }
  }
  // Compile only supported edges. No plan can create a cycle or spawn extra roles.
  const researchers = assignments.map((_, i) => assignments.length === 1 ? "Researcher" : "Researcher " + (i + 1));
  const dependencies: Record<string, string[]> = { Orchestrator: [] };
  for (const name of researchers) dependencies[name] = ["Orchestrator"];
  if (plan.route === "analysis") dependencies.Analyst = researchers;
  dependencies.Writer = plan.route === "direct" ? researchers : ["Analyst"];
  return { assignments, route: plan.route, dependencies };
}

// Adapted from deep-research-chatbot's selectSources. Interleave the searches
// and merge overlapping evidence by original ID. Keep the longest accepted
// quote for each record so the citation viewer always has a single exact match.
export function mergeEvidence(results: (Research | null)[]) {
  const byId = new Map<number, string>();
  for (let rank = 0; rank < 6; rank++) {
    for (const result of results) {
      const hit = result?.findings[rank];
      if (!hit) continue;
      const previous = byId.get(hit.id);
      if (!previous || hit.quote.length > previous.length) byId.set(hit.id, hit.quote);
    }
  }
  return Array.from(byId, ([id, quote]) => ({ id, quote }));
}
