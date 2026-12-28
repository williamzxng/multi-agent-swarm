import { balances, ledger, rates } from "./aggregates.ts";
import { coverage } from "./coverage.ts";
import { approvals, traceLinks } from "./links.ts";
import { schedule } from "./schedule.ts";
import { unique, type Collect, type Metric, type Table } from "./metrics.ts";

// Build candidate measurements only from verified records in this context.
// Never read benchmark definitions, expected values or scenario IDs here.
export function measurements(question: string, evidence: Table) {
  const out: Metric[] = [];
  const rows = [...evidence].sort((a, b) => a.id - b.id);
  const add: Collect = (key, value, method, ids, formula) => {
    const references = unique(ids).sort((a, b) => a - b);
    if (formula && formula.length + method.length > 610) return;
    if (!references.length || references.length > 6 || method.length > 570 || key.length > 100) return;
    if (typeof value === "number" && (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER))
      return;
    out.push({ key, value, method, references, ...(formula && { formula }) });
  };
  for (const tool of [balances, ledger, rates, coverage, schedule, traceLinks, approvals]) {
    const start = out.length;
    try {
      tool(question, rows, add);
    } catch {
      out.length = start;
    } // Unsupported or ambiguous input stays on the normal Writer path.
  }
  return out.filter((m) => out.filter((other) => other.key === m.key).length === 1).slice(0, 48);
}
