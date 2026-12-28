import { scoped, type Table, type Collect } from "./metrics.ts";

type Job = { minutes: number; after: string[] };

// Earliest starts use the slowest predecessor. A backward pass computes
// the latest start that still meets the unconstrained project finish time.
export function criticalPath(jobs: Map<string, Job>) {
  const start = new Map<string, number>(),
    end = new Map<string, number>();
  while (end.size < jobs.size) {
    const prior = end.size;
    for (const [name, job] of jobs) {
      if (end.has(name) || !job.after.every((dep) => end.has(dep))) continue;
      const begin = Math.max(0, ...job.after.map((dep) => end.get(dep)!));
      start.set(name, begin);
      end.set(name, begin + job.minutes);
    }
    if (prior === end.size) return; // cycle or missing dependency
  }
  const finish = Math.max(...end.values());
  const latest = new Map<string, number>();
  for (const name of [...end.keys()].reverse()) {
    const successors = [...jobs].filter(([, job]) => job.after.includes(name));
    latest.set(
      name,
      Math.min(finish, ...successors.map(([next]) => latest.get(next)!)) - jobs.get(name)!.minutes,
    );
  }
  return [...end].map(([name, finish]) => ({
    name,
    start: start.get(name)!,
    finish,
    slack: latest.get(name)! - start.get(name)!,
  }));
}

export function schedule(q: string, rows: Table, add: Collect) {
  if (!/critical path|schedule|earliest/i.test(q)) return;
  const jobs = new Map<string, Job>();
  const changes: [string, number][] = [];
  const ids: number[] = [];
  const key = (s: string) =>
    s
      .toLowerCase()
      .trim()
      .replace(/^final /, "");
  for (const { id, quote } of rows) {
    const [header, body] = quote.split(/\s*·\s*/);
    const match = header.match(/^(\w+) approved( change)?$/i);
    if (!body || !match || !scoped(q, match[1])) continue;
    ids.push(id);
    if (match[2]) {
      const change = body.match(/^Add (\d+) min to (.+?)(?: for |\.|$)/i);
      if (!change) return;
      changes.push([key(change[2]), +change[1]]);
      continue;
    }
    let pending: string[] = [];
    for (const sentence of body.split(/\.\s*/).filter(Boolean)) {
      const parts = sentence.split(/ and then /i);
      let previous = "";
      for (const part of parts) {
        const [name, deps] = part.split(/ (?:starts after|requires|waits for) (?:both )?/i);
        if (deps)
          pending = deps
            .split(/,? and takes |,? takes /i)[0]
            .split(/ and /)
            .map(key);
        const duration = part.match(/\btakes (\d+) min/i);
        if (!duration) {
          if (!deps) return;
          continue;
        }
        const task = key(name.split(/ takes /i)[0]);
        if (jobs.has(task)) return;
        jobs.set(task, { minutes: +duration[1], after: previous ? [previous] : pending });
        previous = task;
        pending = [];
      }
    }
  }
  for (const [name, job] of jobs) {
    for (const [task, n] of changes) if (task === name) job.minutes += n;
    job.after = job.after.map((dep) => {
      const matches = [...jobs.keys()].filter((k) => k.endsWith(" " + dep));
      return !jobs.has(dep) && matches.length === 1 ? matches[0] : dep;
    });
  }
  if (!jobs.size || changes.some(([task]) => !jobs.has(task))) return;
  const times = criticalPath(jobs);
  if (!times) return;
  const trace =
    "Critical path through " +
    times
      .filter((t) => t.slack === 0)
      .map((t) => t.name + " (" + t.finish + ")")
      .join(" → ") +
    ".";
  for (const t of times) {
    if (!t.name.split(" ").some((word) => scoped(q, word))) continue;
    const method =
      trace +
      " " +
      t.name +
      " runs from " +
      t.start +
      " to " +
      t.finish +
      " with " +
      t.slack +
      " minutes of slack.";
    add(t.name + " earliest start", t.start, method, ids);
    add(t.name + " earliest finish", t.finish, method, ids);
    add(t.name + " extra time without delay (slack)", t.slack, method, ids);
  }
}
