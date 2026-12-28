import { ChevronDown, MessagesSquare } from "lucide-react";
import type { Message } from "../lib/contracts";

export default function MessageHistory({ messages }: { messages: Message[] }) {
  if (!messages.length) return null;
  const ids = new Set(messages.flatMap(m => m.sourceIds));
  return <details className="history">
    <summary>
      <MessagesSquare size={17} aria-hidden="true"/>
      <b>Shared context</b>
      <span>{messages.length} {messages.length === 1 ? "message" : "messages"} · {ids.size} {ids.size === 1 ? "source" : "sources"}</span>
      <ChevronDown size={16} aria-hidden="true"/>
    </summary>
    <ol>
      {messages.map(m => <li key={m.sequence}>
        <span className="sequence">{m.sequence}</span>
        <div>
          <strong>{m.from}{m.to === "None" ? " · No handoff" : " → " + m.to}</strong>
          <p>{m.summary}</p>
          {!!m.sourceIds.length && <small>{m.sourceIds.length === 1 ? "Source " : "Sources "}{m.sourceIds.join(", ")}</small>}
        </div>
      </li>)}
    </ol>
    <p className="muted">Messages belong to this question. Open an agent above for its full input and output.</p>
  </details>;
}
