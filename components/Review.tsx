import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { Revision, RunEvent } from "../lib/contracts";
import ReportView from "./ReportView";

type Props = {
  draft: Extract<RunEvent, { type: "draft" }>;
  records: string[];
  offline: boolean;
  revise?: (revision: Revision) => void;
};

export default function Review({ draft, records, offline, revise }: Props) {
  const [decision, decide] = useState<"pending" | "approved" | "rejected" | "requested">("pending");
  const [note, setNote] = useState("");
  const { report, research, critique, disputed } = draft;
  const status = decision === "approved" ? "Approved report" : decision === "rejected" ? "Draft rejected"
    : decision === "requested" ? "Changes requested" : disputed ? "Unresolved feedback" : "Awaiting your approval";
  return <section className="review">
    <div className="review-head">
      <strong>{status}</strong>
      <span>{disputed ? "The review did not resolve all concerns. Automatic revisions have stopped."
        : "The Critic cleared all " + critique.checks.length + " citation checks."}</span>
    </div>
    <details className="history" open={disputed}>
      <summary><b>Citation checks</b><ChevronDown size={16} className="ml-auto"/></summary>
      <ol>{critique.checks.map(check => <li key={check.part}>
        <div>
          <strong>{check.part === 0 ? "Title and summary" : report.sections[check.part - 1].heading}</strong>
          <p>{check.reason}</p>
          <small>{check.verdict === "revise" ? "Needs revision" : "Supported"} · Sources {check.references.join(", ")}</small>
        </div>
      </li>)}</ol>
    </details>
    <ReportView report={report} research={research} records={records}/>
    {decision === "pending" && <div className="decision">
      {!offline && <textarea aria-label="Revision feedback" rows={2} maxLength={500} value={note}
        onChange={e => setNote(e.target.value)} placeholder="What should the Writer change?"/>}
      <div className="flex items-center gap-4 flex-wrap">
        {!disputed && <button className="save" onClick={() => decide("approved")}>Approve report</button>}
        {!offline && <button className="help" disabled={!revise || !note.trim()} onClick={() => {
          if (!revise || !note.trim()) return;
          revise({ draft: report, priorReview: critique, findings: research.findings, note: note.trim() });
          decide("requested");
        }}>Request changes</button>}
        <button className="help" onClick={() => decide("rejected")}>Reject draft</button>
      </div>
      <p className="muted text-xs mt-3">{offline ? "Connect OpenAI for custom revisions."
        : "Requesting changes starts a separate review with up to two paid calls."} Decisions stay in this tab.</p>
    </div>}
  </section>;
}
