import type { Analysis, Message, PeerResearch, Report, Research } from "../contracts.ts";
import { mergeEvidence } from "./research-tools.ts";

// Constructed inside a single run. No shared process globals or chat memory.
export function createContext(count: number, send: (message: Message) => void) {
  const history: Message[] = [];
  const assignments = new Map<number, PeerResearch>();
  let analysis: Analysis | undefined;
  let closed = false;
  let finished = false;

  function publish(from: string, to: Message["to"], summary: string, ids: number[]) {
    const message = { sequence: history.length + 1, from, to, summary, sourceIds: [...new Set(ids)] };
    history.push(message);
    send(structuredClone(message));
  }

  // The worker owns exactly one slot. The check and write are synchronous.
  // Arrival order determines history, but never which source wins a tie.
  function post(index: number, result: PeerResearch) {
    if (closed || !Number.isInteger(index) || index < 0 || index >= count || assignments.has(index)) {
      throw new Error("Research assignment is closed or already published.");
    }
    assignments.set(index, structuredClone(result));
    const owner = count === 1 ? "Researcher" : "Researcher " + (index + 1);
    publish(owner, result.handoff, result.summary, result.findings.map(f => f.id));
  }

  // Peers see a snapshot of short notes. No raw records or model transcripts.
  function notes() {
    return history.filter(m => m.to === "Analyst" || m.to === "Writer")
      .map(({ from, summary }) => ({ from, summary }));
  }

  // Seal the research stage before reading any inbox, including on partial runs.
  function closeResearch() {
    if (closed) throw new Error("Research is already closed.");
    closed = true;
    const ordered = Array.from({ length: count }, (_, index) => assignments.get(index));
    function evidence(to?: "Analyst" | "Writer"): Research["findings"] {
      return mergeEvidence(ordered.map(item => item && (!to || item.handoff === to) ? item : null));
    }
    return { all: evidence(), analyst: evidence("Analyst"), writer: evidence("Writer") };
  }

  function passInsights(result: Analysis, evidenceIds: number[] = []) {
    if (!closed || analysis || finished) throw new Error("The analysis slot is unavailable.");
    analysis = structuredClone(result);
    publish("Analyst", "Writer", analysis.insights[0].text, [...analysis.insights.flatMap(i => i.references), ...evidenceIds]);
    return structuredClone(analysis);
  }

  function complete(report: Report) {
    if (!closed || finished) throw new Error("The report slot is unavailable.");
    finished = true;
    publish("Writer", "User", report.summary.text, [report.summary, ...report.sections].flatMap(p => p.references));
  }

  function reviewMessage(from: "Analyst" | "Writer" | "Critic" | "User" | "Server", to: "Critic" | "Writer" | "User" | "Analyst",
    summary: string, ids: number[]) {
    if (!closed || finished) throw new Error("Review is unavailable.");
    publish(from, to, summary, ids);
    if (to === "User") finished = true;
  }

  return { post, notes, closeResearch, passInsights, complete, reviewMessage };
}
