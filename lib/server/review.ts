import type { Critique, Report, Research } from "../contracts.ts";

// Build the citation list ourselves. The Critic cannot choose which claims
// to skip, add new sources or substitute another passage for a cited quote.
export function reviewParts(draft: Report, findings: Research["findings"]) {
  const quotes = new Map(findings.map(f => [f.id, f.quote]));
  return [draft.summary, ...draft.sections].map(({ text, references }, part) => ({
    part, heading: part === 0 ? draft.title : draft.sections[part - 1].heading,
    text, references, evidence: references.map(id => ({ id, quote: quotes.get(id) })),
  }));
}

export function coversDraft(critique: Critique, parts: ReturnType<typeof reviewParts>) {
  return critique.checks.length === parts.length && critique.checks.every((check, index) => {
    const { references, evidence } = parts[index];
    return check.part === index && check.references.length === references.length &&
      evidence.every(({ id, quote }, i) => !!quote && check.references[i] === id);
  });
}

// A negative verdict alone can flag a dispute, but cannot authorize an
// automatic rewrite. Require a verbatim excerpt tied to this exact part.
export function anchored(check: Critique["checks"][number], parts: ReturnType<typeof reviewParts>) {
  const match = check.reason.match(/^\[(\d+)\]\s*["“]([^"”]{5,180})["”]\s+(.{10,})$/s);
  if (!match) return false;
  return !!parts[check.part]?.evidence.some(e => e.id === Number(match[1]) && e.quote?.includes(match[2]));
}

// A rewrite of one field must not lose the evidence for an unchanged,
// independently supported claim. Restore only verbatim matches. A changed
// value, explanation or disputed section must stand on its own citations.
export function retainSupportedSections(next: Report, draft: Report, review: Critique) {
  for (const section of next.sections) {
    const index = draft.sections.findIndex(s => s.heading === section.heading && s.text === section.text);
    if (index >= 0 && review.checks[index+1]?.verdict === "supported") {
      section.references = [...new Set([...section.references, ...draft.sections[index].references])];
    }
  }
}
