import type { Mode } from "../lib/data";
import type { Timing } from "../lib/contracts";
import { seconds } from "./Workflow";

type Props = {
  mode: Mode;
  timing: Timing;
  previous?: Timing;
  compare?: () => void;
  offline: boolean;
  split?: boolean;
  shared?: boolean;
};

export default function RunTiming({ mode, timing, previous, compare, offline, split, shared }: Props) {
  if (shared) return <div className="timing">One model call and local calculations · Total {seconds(timing.totalMs)}</div>;
  if (split) return <div className="timing">Parallel answers and local merge · Total {seconds(timing.totalMs)}</div>;
  if (mode === "single") return <div className="timing">{offline && "Example · "}Total {seconds(timing.totalMs)}</div>;
  if (!previous) return <div className="timing">
    <span>{offline && "Example · "}{timing.planningMs !== undefined && <>Planning {seconds(timing.planningMs)} · </>}Research {seconds(timing.researchMs)} · Total {seconds(timing.totalMs)}</span>
    {compare && <button onClick={compare} title={offline ? "Replay the example" : "Start a second run with up to five paid calls"}>Compare with {mode === "parallel" ? "sequential" : "parallel"}</button>}
  </div>;

  const parallel = mode === "parallel" ? timing : previous;
  const sequential = mode === "sequential" ? timing : previous;
  const saved = sequential.researchMs - parallel.researchMs;
  return <div className="comparison">
    <table>
      <caption>{offline ? "Example timings" : "Same question and sources"} · One run per mode</caption>
      <thead><tr><th>Mode</th><th>Research</th><th>Total</th></tr></thead>
      <tbody>
        <tr><th>Sequential</th><td>{seconds(sequential.researchMs)}</td><td>{seconds(sequential.totalMs)}</td></tr>
        <tr><th>Parallel</th><td>{seconds(parallel.researchMs)}</td><td>{seconds(parallel.totalMs)}</td></tr>
      </tbody>
    </table>
    <p>{Math.abs(saved) < 10 ? "Research times were nearly identical." :
      `Parallel research took ${seconds(Math.abs(saved))} ${saved > 0 ? "less" : "more"} on this run.`}</p>
  </div>;
}
