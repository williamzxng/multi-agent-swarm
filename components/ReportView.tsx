import { useState } from "react";
import type { Report, Research } from "../lib/contracts";

export default function ReportView({ report, research, records }: {
  report: Report; research: Research; records: string[];
}) {
  const [source, setSource] = useState<number>();
  const quote = research.findings.find(f => f.id === source)?.quote;
  const record = source && records[source - 1];

  function paragraph(point: Report["summary"]) {
    return <p>{point.text} {point.references.map(id =>
      <button key={id} className="citation" aria-pressed={source === id} aria-label={`View source ${id}`}
        onClick={() => setSource(source === id ? undefined : id)}>{id}</button>
    )}</p>;
  }

  // A short answer can fill both required fields with the same sentence.
  // Leave the underlying report and the Critic’s per-part checks intact.
  const sections = report.sections.filter(part => part.text !== report.summary.text ||
    part.references.join(",") !== report.summary.references.join(","));

  return <section className="report">
    <h2>{report.title}</h2>
    {paragraph(report.summary)}
    {sections.map((part, i) => <div key={i}>
      <h3>{part.heading}</h3>{paragraph(part)}
    </div>)}
    {record && quote && <aside className="evidence" aria-live="polite">
      <div className="flex justify-between mb-2">
        <strong>Source {source}</strong><button onClick={() => setSource(undefined)}>Close</button>
      </div>
      {record.slice(0, record.indexOf(quote))}<mark>{quote}</mark>{record.slice(record.indexOf(quote) + quote.length)}
    </aside>}
  </section>;
}
