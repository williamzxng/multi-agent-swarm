import { calculate } from "../calculator.ts";
import { scoped, unique, type Collect, type Table } from "./metrics.ts";

// Parse batches as keyed transactions. Refuse conflicting duplicate amounts.
export function ledger(q: string, rows: Table, add: Collect) {
  if (!/order|ledger|refund/i.test(q)) return;
  const amounts = new Map<string, number>(),
    voids = new Set<string>();
  const refunds: [string, number][] = [],
    base: number[] = [],
    adjustments: number[] = [];
  for (const { id, quote } of rows) {
    const [scope, label, data] = quote.split(/\s*·\s*/);
    if (!data || !scoped(q, scope)) continue;
    if (/^final void/i.test(label)) {
      for (const key of data.match(/\b[A-Z]+\d+\b/g) ?? []) voids.add(key);
      base.push(id);
      continue;
    }
    const refund = /^final refunds?$/i.test(label);
    if (!refund && !/^batch \w+$/i.test(label)) continue;
    const pairs = [...data.matchAll(/\b([A-Z]+\d+)\s+(\d+)\b/g)];
    if (!pairs.length) return;
    for (const [, key, amount] of pairs) {
      if (refund) refunds.push([key, +amount]);
      else {
        if (amounts.has(key) && amounts.get(key) !== +amount) return;
        amounts.set(key, +amount);
      }
    }
    (refund ? adjustments : base).push(id);
  }
  const kept = [...amounts].filter(([key]) => !voids.has(key));
  if (!kept.length || refunds.some(([key]) => !amounts.has(key))) return;
  const debits = refunds.filter(([key]) => !voids.has(key)).map(([, n]) => n);
  const ids = [...base, ...adjustments];
  const expression = kept.map(([, n]) => n).join("+") + debits.map((n) => "-" + n).join("");
  add(
    "Retained order count",
    kept.length,
    "Distinct orders after voids include " + kept.map(([key]) => key).join(", ") + ".",
    base,
  );
  add(
    "Net after final refunds",
    calculate(expression),
    "Sum each retained amount once and subtract final refunds. " + expression + ".",
    ids,
    expression,
  );
  const fee = q.match(/(\d+(?:\.\d+)?)%\s+fee/i);
  if (fee && +fee[1] <= 100 && /round\w*[^.]*down/i.test(q)) {
    const formula = "floor((" + expression + ")*(100-" + fee[1] + ")/100)";
    add(
      "Payout after fee rounded down",
      calculate(formula),
      "Deduct the " + fee[1] + "% fee from the net, then round down once.",
      ids,
      formula,
    );
  }
}

export function rates(q: string, rows: Table, add: Collect) {
  if (!/percent|success|rate/i.test(q)) return;
  const data = rows.flatMap(({ id, quote }) => {
    const [scope, group, body] = quote.split(/\s*·\s*/);
    const m = body?.match(/^(\w+) (\d+) successes in (\d+) trials\b/i);
    return m && scoped(q, scope) && +m[3] > 0 && +m[2] <= +m[3]
      ? [{ id, group, version: m[1], hits: +m[2], n: +m[3] }]
      : [];
  });
  const versions = unique(data.map((r) => r.version)).sort();
  const groups = unique(data.map((r) => r.group));
  if (new Set(data.map((r) => r.version + " " + r.group)).size !== data.length) return;
  for (const v of versions) {
    const match = data.filter((r) => r.version === v);
    const ratio = "(" + match.map((r) => r.hits).join("+") + ")/(" + match.map((r) => r.n).join("+") + ")";
    const decimals = q.match(/(\d+) decimal places/i)?.[1] ?? "2";
    const formula = "round(100*" + ratio + "," + decimals + ")";
    add(
      "Pooled percentage for " + v,
      calculate(formula),
      "Weight each group by its trial count. The pooled fraction is " + ratio + ".",
      match.map((r) => r.id),
      formula,
    );
  }
  if (versions.length < 2 || groups.length * versions.length !== data.length) return;
  const top = groups.map((group) => {
    const sorted = data.filter((r) => r.group === group).sort((a, b) => b.hits / b.n - a.hits / a.n);
    return sorted[0].hits / sorted[0].n > sorted[1].hits / sorted[1].n ? sorted[0].version : null;
  });
  if (top[0] && unique(top).length === 1) {
    const details = data.map((r) => r.group + " " + r.version + " " + r.hits + "/" + r.n).join(", ");
    add(
      "Winner within every individual group",
      top[0],
      details + ". Different group weights can reverse the pooled ranking.",
      data.map((r) => r.id),
    );
  }
}

export function balances(q: string, rows: Table, add: Collect) {
  if (!/inventory|stock|balance/i.test(q)) return;
  const entries = new Map<string, { n: number; id: number; opening: boolean }[]>();
  function post(site: string, n: number, id: number, opening = false) {
    const list = entries.get(site) ?? [];
    list.push({ n, id, opening });
    entries.set(site, list);
  }
  for (const { id, quote } of rows) {
    const [prefix, body, details] = quote.split(/\s*·\s*/);
    if (!body || !scoped(q, prefix.split(" ")[0])) continue;
    const opening = body.match(/^(\w+) opens with (\d+) units/i);
    const transfer = body.match(/^(\d+) from (\w+) to (\w+)/);
    const shipped = body.match(/^(\w+) shipped (\d+) units/i);
    const adjustment = body.match(/^(\w+) approved adjustments$/i);
    if (opening) post(opening[1], +opening[2], id, true);
    if (transfer && / completed transfer\b/i.test(prefix)) {
      post(transfer[2], -transfer[1], id);
      post(transfer[3], +transfer[1], id);
    }
    if (shipped && / dispatch$/i.test(prefix)) post(shipped[1], -shipped[2], id);
    if (adjustment && details) {
      for (const [, n, kind] of details.matchAll(/(\d+) (new|damaged) units/gi)) {
        post(adjustment[1], kind.toLowerCase() === "new" ? +n : -n, id);
      }
    }
  }
  for (const [site, items] of entries) {
    if (items.filter((r) => r.opening).length !== 1) continue;
    const formula = items
      .sort((a, b) => Number(b.opening) - Number(a.opening))
      .map((r, i) => (i && r.n >= 0 ? "+" : "") + r.n)
      .join("");
    add(
      site + " closing usable balance",
      calculate(formula),
      "Opening units plus signed transfers, receipts, damage and dispatches. " + formula + ".",
      items.map((r) => r.id),
      formula,
    );
  }
}
