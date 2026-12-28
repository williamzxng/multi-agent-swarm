import { scoped, type Collect, type Table } from "./metrics.ts";

// Version numbers are part of each node's identity. Confirmed overrides
// retain the provenance of the original assignment as well as the change.
export function traceLinks(q: string, rows: Table, add: Collect) {
  const links = new Map<string, { to: string; ids: number[] }>();
  const changes = new Map<string, { to: string; id: number }>();
  const starts = new Set<string>(),
    ambiguous = new Set<string>();
  function link(from: string, to: string, id: number, root = false) {
    if (links.has(from) && links.get(from)?.to !== to) ambiguous.add(from);
    links.set(from, { to, ids: [id] });
    if (root) starts.add(from);
  }
  for (const { quote, id } of rows) {
    const [header, body] = quote.split(/\s*·\s*/);
    if (body && scoped(q, header.replace(/ delivery$/i, ""))) {
      for (const [, name, target] of body.matchAll(/(\w+) (?:pins \w+|from) (\w+)/g))
        link(name, target, id, true);
    }
    const edge = quote.match(/^(?:Published )?\w+ (\w+(?: v\d+)?) (?:uses \w+|by) (\w+(?: v\d+)?)\.$/);
    if (edge && !/^(draft|proposed|rejected|archived)\b/i.test(quote)) link(edge[1], edge[2], id);
    const owner = body?.match(/^(\w+) belongs to (\w+)\./);
    if (owner) link(owner[1], owner[2], id);
    if (body && / signed \w+ rota$/i.test(header) && scoped(q, header)) {
      for (const [, team, name] of body.matchAll(/(\w+) ([A-Z]+)\b/g)) link(team, name, id);
    }
    const swap = body?.match(/^(\w+) goes to (\w+)/);
    if (
      swap &&
      / confirmed replacement$/i.test(header) &&
      scoped(q, header.replace(/ confirmed replacement$/i, ""))
    ) {
      if (changes.has(swap[1])) ambiguous.add(swap[1]);
      changes.set(swap[1], { to: swap[2], id });
    }
  }
  for (const start of starts) {
    const path = [start],
      ids: number[] = [];
    let node = start;
    while (links.has(node) && !ambiguous.has(node)) {
      const edge = links.get(node)!;
      ids.push(...edge.ids);
      const change = changes.get(node);
      if (change) ids.push(change.id);
      node = change?.to ?? edge.to;
      if (path.includes(node)) break;
      path.push(node);
    }
    if (!links.has(node) && path.length > 2 && /^[A-Z]+$/.test(node)) {
      add(start + " final assigned person", node, "Follow " + path.join(" → ") + ".", ids);
    }
  }
}

// For pass/fail checklists, prefer the latest approved test result. A
// waiver can only cover a test explicitly made waivable in the question.
export function approvals(q: string, rows: Table, add: Collect) {
  const decision = q.match(/decide ([A-Z]+) or ([A-Z]+)/);
  const tests = [...q.matchAll(/passed (\w+) test/gi)].map((m) => m[1]);
  const exception = q.match(/waiver may replace a failed (\w+) test/i)?.[1];
  if (!decision || !tests.length || !/latest approved/i.test(q)) return;
  const groups = new Map<string, Table>();
  for (const row of rows) {
    const [name, scope] = row.quote.split(" ");
    if (!scope || !scoped(q, scope)) continue;
    groups.set(name, [...(groups.get(name) ?? []), row]);
  }
  for (const [name, group] of groups) {
    const ids: number[] = [],
      reasons: string[] = [];
    let allowed = true;
    for (const test of tests) {
      const results = group
        .flatMap(({ id, quote }) => {
          const m = quote.match(/· approved (\w+) v(\d+) (PASS|FAIL)\./);
          return m && m[1] === test ? [{ id, version: +m[2], status: m[3] }] : [];
        })
        .sort((a, b) => b.version - a.version);
      const last = results[0];
      if (!last || last.version === results[1]?.version) break;
      ids.push(last.id);
      const waivers = group.filter((r) => r.quote.includes(test + " waiver"));
      const failed = last.status === "FAIL";
      const waived =
        failed &&
        test === exception &&
        waivers.some((r) => r.quote.endsWith("· signed " + test + " waiver granted for this build."));
      if (failed && test === exception) ids.push(...waivers.map((r) => r.id));
      reasons.push(
        test +
          " v" +
          last.version +
          " " +
          last.status +
          (waived ? " with a signed exception" : failed ? " without a valid exception" : ""),
      );
      if (failed && !waived) allowed = false;
    }
    if (reasons.length === tests.length)
      add(name + " decision", decision[allowed ? 1 : 2], reasons.join(", ") + ".", ids);
  }
}
