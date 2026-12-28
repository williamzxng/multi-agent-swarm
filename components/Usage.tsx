import { ChevronDown } from "lucide-react";
import { usageRows } from "../lib/cost";
import type { RunEvent } from "../lib/contracts";

export default function Usage({ events }: { events: RunEvent[] }) {
  const rows = usageRows(events);
  if (!rows.length) return null;
  const tokens = rows.reduce((n, { usage }) => n + (usage ? usage.input + usage.output : 0), 0);
  const subtotal = rows.reduce((n, row) => n + (row.cost ?? 0), 0);
  const partial = rows.some(r => !r.usage && r.cost !== 0);
  const priced = rows.some(r => r.cost !== undefined);
  const incomplete = rows.some(r => r.cost === undefined);
  return <details className="history usage">
    <summary>
      <b>Usage</b>
      <span>{tokens.toLocaleString("en-US")} tokens{partial && " reported"} · {priced
        ? <>Est. USD ${subtotal.toFixed(5)}{incomplete && " (partial)"}</> : "Cost unavailable"}</span>
      <ChevronDown size={16} aria-hidden="true"/>
    </summary>
    <table>
      <thead><tr><th>Agent</th><th>Input</th><th>Cached</th><th>Written</th><th>Output</th><th>Est. USD</th></tr></thead>
      <tbody>{rows.map(({ label, usage, cost }) => <tr key={label}>
        <th>{label}</th><td>{usage?.input ?? "—"}</td><td>{usage ? usage.cached ?? 0 : "—"}</td>
        <td>{usage ? usage.cacheWrite ?? 0 : "—"}</td><td>{usage?.output ?? "—"}</td><td>{cost?.toFixed(6) ?? "—"}</td>
      </tr>)}</tbody>
    </table>
    <p>Input includes cache reads and writes. Estimates use standard rates for each model. Missing usage or unknown pricing is excluded.</p>
  </details>;
}
