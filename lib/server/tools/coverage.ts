import { scoped, type Table, type Collect } from "./metrics.ts";
import { calculate, recordDetails } from "../calculator.ts";

// Turn versioned timelines or lists into all available coverage levels.
// Keep data IDs inside the parser. Model-generated IDs never enter a formula.
export function coverage(q: string, rows: Table, add: Collect) {
  const nodes = new Map<string, { version: number; id: number }>();
  const lists: number[] = [],
    exclusions: number[] = [];
  for (const { id, quote } of rows) {
    const [scope, label, data] = quote.split(/\s*·\s*/);
    if (!data || !scoped(q, scope)) continue;
    const node = label.match(/^signed (\w+) v(\d+)$/i);
    if (node && /\[\d+,\s*\d+\)/.test(data)) {
      const current = nodes.get(node[1]);
      if (!current || +node[2] > current.version) nodes.set(node[1], { version: +node[2], id });
    }
    if (/^\d+(?:\s+\d+)+\.?$/.test(data)) {
      const category = label.replace(/ IDs?$/i, "");
      const exclude = q.match(/(?:remov\w+|exclud\w+|except) ([^.]+)/i)?.[1];
      if (exclude && scoped(exclude, category)) exclusions.push(id);
      else if (!/ IDs?$/i.test(label)) lists.push(id);
    }
  }
  function levels(op: "members" | "duration", ids: number[], omit: number[]) {
    if (ids.length < 2 || ids.length + omit.length > 6) return;
    for (let k = 1; k <= ids.length; k++) {
      const args = [k, ...ids, ...omit.map((id) => -id)];
      const formula = op + "(" + args.join(",") + ")";
      const detail = recordDetails(op, args, rows);
      const unit = op === "duration" ? "timelines" : "lists";
      const suffix = omit.length ? " after exclusions" : "";
      const key = "At least " + k + " of " + ids.length + " " + unit + suffix;
      add(key, calculate(formula, rows), key + ". " + detail, [...ids, ...omit], formula);
    }
  }
  if (/interval|minutes|overlap/i.test(q))
    levels(
      "duration",
      [...nodes.values()].map((n) => n.id),
      [],
    );
  if (/lists|unique|overlap/i.test(q)) {
    levels("members", lists, []);
    if (exclusions.length) levels("members", lists, exclusions);
  }
}
