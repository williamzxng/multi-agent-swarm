import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { limits, names, roles, sample, focusLabels, type Focus } from "../lib/data";

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} onCancel={close} aria-label={title}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="p-6 sm:p-8">
      <div className="flex justify-between items-center mb-4">
        <h2>{title}</h2>
        <button onClick={close} aria-label="Close"><X size={22}/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function Help({ offline, close }: { offline: boolean; close: () => void }) {
  return <Modal title="How Swarm works" close={close}>
    <p>Choose a dataset and ask a question. Each agent sees your question and just the data it needs.</p>
    <ol className="my-5 space-y-3">
      {names.map((name, i) => <li key={name}><b>{i+1}. {name}</b> · {roles[name]}</li>)}
    </ol>
    <p className="mb-4"><b>Auto</b> uses local rules before any model call. Lookups and routine calculations go to a single Writer. Separate groups can go to Parallel. Conflicts, constrained choices, recommendations and requests for verification can go to Reviewed. The preview explains why. Only active agents use their role settings.</p>
    <p className="mb-4"><b>Single</b> always uses one Writer with access to the records, calculator and citation checks. There is no automatic escalation. Choose Reviewed yourself for a second opinion.</p>
    <p className="mb-4"><b>Reviewed</b> can ask the Analyst and Writer to solve the same question independently. The Critic compares drafts against the evidence and selects one for review. The Writer can correct a draft once automatically. Check the sources yourself before approving. Unresolved drafts need changes or rejection. Your decisions stay in this tab.</p>
    <p className="mb-4"><b>Decentralised</b> skips the supervisor. Each Researcher posts a short note and chooses the Analyst or Writer. Later Researchers can read existing notes but can only quote their own records. Open <b>Shared context</b> to follow the handoffs.</p>
    <p className="mb-4"><b>Orchestrated</b> plans up to three research topics from source previews. It picks records or searches locally by word overlap. The Writer can summarise verified quotes directly or wait for the Analyst to interpret them.</p>
    <p className="mb-4"><b>Parallel</b> uses one Analyst to plan a calculation for matching numeric tables. The server applies it locally to each group. Other independent groups use up to four concurrent Writers. Start each line with a label like <code>[North]</code> or <code>[South]</code> and ask “Calculate revenue for each region separately.” You can also ask for one answer per record on two to four records. Results keep the original source numbers and merge locally.</p>
    <p className="mb-4">For other requests, manual Parallel splits the sources into up to three groups and runs two Researchers at a time. <b>Sequential</b> uses the same groups one at a time. <b>Original</b> gives all sources to one Researcher.</p>
    <p>Open Network to follow handoffs or Timeline to compare overlapping calls. Replay animates the recorded handoffs for free. Click an agent to inspect its input, output, time and tokens. Click a citation in the report to see the original passage.</p>
    <p className="note">{offline ? <>Example mode plays three handwritten runs on the sample data. Set <code>OPENAI_API_KEY</code> in <code>.env.local</code> and restart the server to use OpenAI.</> :
      "Live mode sends your question and dataset to OpenAI. For broad named results, Reviewed and Orchestrated teams can read source batches locally before analysis. Selecting a Researcher specialisation uses the model instead. Reviewed runs use up to eight calls. A manual revision uses up to two. Orchestrated runs use up to six. Other modes use up to five. Automatic retries are off. Comparing modes starts another run."} Each question starts fresh. Reloading clears this chat.</p>
  </Modal>;
}

export function Dataset({ records, save, close }: { records: string[]; save: (data: string[]) => void; close: () => void }) {
  const [raw, setRaw] = useState(records.join("\n"));
  const lines = raw.split("\n").map(line => line.trim()).filter(Boolean);
  const valid = lines.length > 0 && lines.length <= limits.records && lines.every(line => line.length <= limits.record);
  return <Modal title="Reference data" close={close}>
    <p>Start with fictional product feedback or paste your own records, one per line. Each line becomes a numbered source. Prefix related lines with the same label, such as [North] or [South], for separate group answers.</p>
    <textarea className="dataset" aria-label="Reference records" value={raw}
      onChange={e => setRaw(e.target.value)} rows={12}/>
    <p className={valid ? "muted text-sm" : "text-accent text-sm"}>{lines.length} / {limits.records} sources · 1–{limits.record} characters per line</p>
    <div className="mt-6 flex justify-between items-center gap-3">
      <button className="help" onClick={() => setRaw(sample.join("\n"))}>Restore sample</button>
      <button className="save" disabled={!valid} onClick={() => save(lines)}>Use dataset</button>
    </div>
  </Modal>;
}

export function RoleSettings({ focus, save, close, offline }: {
  focus: Focus; save: (next: Focus) => void; close: () => void; offline: boolean;
}) {
  const [next, setNext] = useState(focus);
  return <Modal title="Agent roles" close={close}>
    <p>Choose an extra focus for each role. Changes apply to new questions whenever that agent runs. Retries and revisions keep the original settings.</p>
    {offline && <p className="note">Offline examples have fixed answers. Connect OpenAI to use these settings.</p>}
    <div className="my-5">
      {names.map(name => <label key={name} className="role-option">
        <span><b>{name}</b><br/>{focusLabels[name]}</span>
        <input type="checkbox" disabled={offline} checked={!!next[name]}
          onChange={e => setNext({ ...next, [name]: e.target.checked })}/>
      </label>)}
    </div>
    <div className="flex justify-between items-center">
      <button className="help" onClick={() => setNext({})}>Reset to defaults</button>
      <button className="save" onClick={() => save(next)}>Save roles</button>
    </div>
  </Modal>;
}
