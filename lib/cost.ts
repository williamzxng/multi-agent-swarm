import type { RunEvent, Usage } from "./contracts.ts";

// Standard USD per million text tokens. Keep the old rate for saved runs.
// https://developers.openai.com/api/docs/models/gpt-6-luna
export function estimate(model: string, usage?: Usage) {
  if (["Offline example", "Local record read", "Local calculator"].includes(model)) return 0;
  if (!usage) return undefined;
  const { input, output, cached = 0, cacheWrite = 0 } = usage;
  if (cached + cacheWrite > input || [input, output, cached, cacheWrite].some(n => !Number.isSafeInteger(n) || n < 0)) return undefined;
  if (/^gpt-6-luna(?:-\d{4}-\d{2}-\d{2})?$/.test(model)) {
    const prompt = (input - cached - cacheWrite) * 0.10 + cached * 0.01 + cacheWrite * 0.125;
    return (input > 272_000 ? prompt * 2 + output * 0.75 : prompt + output * 0.50) / 1_000_000;
  }
  if (["gpt-5.4-mini", "gpt-5.4-mini-2026-03-17"].includes(model))
    return ((input - cached) * 0.75 + cached * 0.075 + output * 4.5) / 1_000_000;
  return undefined;
}

export function usageRows(events: RunEvent[]) {
  const ends = events.filter(e => e.type === "finish" || e.type === "error" || e.type === "branch-error");
  return events.filter(e => e.type === "start").map(start => {
    const usage = ends.find(e => e.name === start.name && e.batch === start.batch && e.round === start.round)?.usage;
    const number = start.batch ?? start.round;
    const label = start.model==="Local calculator" ? "Calculate "+number : number ? start.name + " " + number : start.name;
    return { label, usage, cost: estimate(start.model, usage) };
  });
}
