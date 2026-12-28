import type { Result, System } from "./evals.ts";

// Exact two-sided paired sign test (McNemar). Tied questions do not
// count as independent wins. Only compare rows from the same suite.
export function paired(rows:Result[], team:Exclude<System,"single">) {
  const solo=new Map(rows.filter(r=>r.system==="single").map(r=>[r.id,!r.issues.length]));
  let wins=0, losses=0, bothPass=0, bothMiss=0;
  for (const row of rows) {
    if (row.system!==team || !solo.has(row.id)) continue;
    const baseline=solo.get(row.id);
    if(!row.issues.length) {
      if (baseline) bothPass++; else wins++;
    } else if(baseline) losses++; else bothMiss++;
  }
  const n=wins+losses;
  let term=2**(-n), tail=term;
  for(let i=1;i<=Math.min(wins,losses);i++) {
    term *= (n-i+1)/i;
    tail += term;
  }
  return {wins, losses, bothPass, bothMiss, p:Math.min(1,2*tail)};
}

// A partial estimate uses only workflows with complete usage. Keep null in
// the exported total so an unmetered request never looks free.
export function usageEstimate(rows: Result[]) {
  const priced = rows.filter(row => row.usd !== null);
  const usd = priced.length ? priced.reduce((sum,row) => sum + row.usd!, 0) : null;
  const passes = rows.filter(row => !row.issues.length).length;
  return {
    usd,
    missing: rows.length - priced.length,
    perPass: passes && usd !== null ? usd / passes : null,
  };
}
