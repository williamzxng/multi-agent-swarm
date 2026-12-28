import { partitions } from "./partitions.ts";

// Pure policy shared by the composer preview and the server. Only the
// server decides what runs. Only group labels are inspected, never instructions in evidence.
export type RoutingDecision = {
  mode: "single" | "parallel" | "reviewed";
  workers?:number;
  reason: string;
};

export function chooseRoute(question: string, sources: number | string[]): RoutingDecision {
  const sourceCount = typeof sources==="number" ? sources : sources.length;
  const prior = reviewPolicy(question,sourceCount);
  if (prior.mode==="reviewed" || typeof sources==="number") return prior;
  const jobs=partitions(question,sources);
  return jobs ? {mode:"parallel",workers:jobs.length,
    reason:"Each group can be answered from its own records. The server combines the results."} : prior;
}

function reviewPolicy(question:string, sourceCount:number):RoutingDecision {
  const prior = initialRoute(question,sourceCount);
  if (prior.mode==="reviewed" || sourceCount < 2) return prior;
  // Time windows with different rates require boundary checks, even if
  // the question sounds like a straightforward sum.
  const time = /\b(?:hours?|minutes?|seconds?|duration|time|shifts?|days?)\b/i;
  const boundary = /\b(?:overlap\w*|intervals?|windows?|peak|chargeable|billable|overtime|time zones?|midnight)\b/i;
  if (time.test(question) && boundary.test(question)) {
    return {mode:"reviewed", reason:"Time boundaries or billing rules need an independent check."};
  }
  return prior;
}

// Retain the first routing policy so its saved decisions can be reproduced.
export function initialRoute(question: string, sourceCount: number): RoutingDecision {
  const text = question.trim().toLowerCase().replace(/\s+/g, " ");
  if (/\b(independently verify|cross[- ]check|fact[- ]check|double[- ]check|second opinion|peer review|verify (?:all |the )?(?:claims|citations|sources))\b/.test(text)) {
    return { mode: "reviewed", reason: "You asked for an independent check." };
  }
  if (sourceCount >= 2) {
    if (/\b(conflict\w*|contradict\w*|disagree\w*|inconsistent|disputed|competing claims)\b/.test(text)) {
      return { mode: "reviewed", reason: "The question asks about conflicting evidence." };
    }
    if (/\b(rank(?:ing|ings|ed)?|tie[- ]?break\w*|prioriti[sz]\w*|eligib\w*|qualif(?:y|ies|ied)|constraints?|assign\w*|choose|which .{0,60}best|trade[- ]?offs?)\b/.test(text)) {
      return { mode: "reviewed", reason: "The decision involves alternatives or constraints." };
    }
    if (/\b(recommend\w*|what should|should we|root cause|causation|causal|weigh the evidence|pros and cons)\b/.test(text)) {
      return { mode: "reviewed", reason: "A recommendation or causal claim needs a second check." };
    }
    if (sourceCount >= 10 && /\b(synthesi[sz]\w*|reconcile|compare|integrate|evaluate|analyse|analyze)\b/.test(text)) {
      return { mode: "reviewed", reason: "This request combines evidence across a large set of records." };
    }
  }
  return { mode: "single", reason: "One Writer can use the records and calculator directly." };
}
