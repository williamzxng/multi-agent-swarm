import type { Result } from "./evals.ts";

// Never count a missing charge as a free run. Keep every attempted
// workflow in accuracy and latency, including unmetered failures.
export function matchedSpend(reviewed: Result[], auto: Result[]) {
  const byId = new Map(reviewed.map(row => [row.id, row.usd]));
  let count = 0, before = 0, after = 0;
  for (const row of auto) {
    const prior = byId.get(row.id);
    if (prior == null || row.usd == null) continue;
    count++;
    before += prior;
    after += row.usd;
  }
  return { count, before, after, saved: before > 0 ? 1 - after / before : null };
}
