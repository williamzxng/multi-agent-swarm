import { useEffect, useId, useState } from "react";
import { Controls, Handle, MarkerType, Position, ReactFlow, type Node, type NodeProps } from "@xyflow/react";
import { seconds, status, type Link, type Step } from "../lib/trace";
import { focusLabels } from "../lib/data";
import Mascot from "./Mascot";

type Props = {
  steps: Step[]; links: Link[]; stopped: boolean; selected: string | null; select: (label: string) => void;
  elapsed: number; complete: boolean; active: number | null;
};
type AgentNode = Node<{
  step: Step; state: string; selected: boolean; select: Props["select"];
}>;

function AgentCard({ data, targetPosition, sourcePosition }: NodeProps<AgentNode>) {
  const { step, state, selected, select } = data;
  const { name, label, start, end } = step;
  return <>
    <Handle type="target" position={targetPosition!}/>
    <button className="node-card nodrag nopan"
      aria-label={[label, start?.focused && "Custom focus", state, end && seconds(end.ms)].filter(Boolean).join(" ")}
      aria-expanded={selected} data-status={state} onClick={() => select(label)}
      title={start?.focused ? focusLabels[name] : step.task ?? step.range}>
      <Mascot name={name}/>
      <span><b>{label}</b>{start?.focused && <sup aria-label="Custom focus">✦</sup>}
        <small>{state}{end && " · " + seconds(end.ms)}</small>
      </span>
    </button>
    <Handle type="source" position={sourcePosition!}/>
  </>;
}
const nodeTypes = { agent: AgentCard };

export default function AgentNetwork({ steps, links, stopped, selected, select, elapsed, complete, active }: Props) {
  const id = useId().replaceAll(":", "");
  const [vertical, setVertical] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 640px)");
    const resize = () => setVertical(media.matches);
    resize();
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  const roles = [...new Set(steps.map(s => s.name))];
  const researchers = steps.filter(s => s.name === "Researcher");
  const calculators = steps.filter(s=>s.label.startsWith("Calculate "));
  const mixed = roles.includes("Analyst") && links.some(l => l.from.startsWith("Researcher") && l.to.startsWith("Writer"));
  const independent = steps.some(s=>s.name==="Analyst" && s.start?.input && typeof s.start.input==="object" && "independent" in s.start.input);
  const groups = roles.length===1 && roles[0]==="Writer" && steps.length>1;
  const nodes: AgentNode[] = steps.map(step => {
    const { name, label } = step;
    let column = roles.indexOf(name);
    let lane = 0;
    let input = vertical ? Position.Top : Position.Left;
    let output = vertical ? Position.Bottom : Position.Right;
    if (groups) {
      const index=steps.indexOf(step);
      column = vertical ? index : index%2;
      lane = vertical ? 0 : Math.floor(index/2);
    }
    if (calculators.includes(step)) lane=calculators.indexOf(step)-(calculators.length-1)/2;
    if (name === "Researcher") lane = researchers.indexOf(step) - (researchers.length - 1) / 2;
    if (mixed && name === "Analyst") lane = 1;
    if (independent && (label==="Writer 1" || name==="Analyst")) {
      column = roles.indexOf("Analyst");
      lane = name==="Analyst" ? -0.65 : 0.65;
    }
    if (independent && label==="Critic 1") column = roles.indexOf("Writer");
    // The correction runs back along a second row, so the arrows never
    // double back over the original draft or overwrite its inspection data.
    if (label === "Critic 1") output = vertical ? Position.Right : Position.Bottom;
    if (!groups && (label === "Writer 2" || label === "Critic 2")) {
      lane = 1;
      column = roles.indexOf(name === "Writer" ? "Critic" : "Writer");
      if (independent) { column--; lane = 2; }
      input = label === "Writer 2" ? (vertical ? Position.Left : Position.Top)
        : (vertical ? Position.Bottom : Position.Right);
      output = vertical ? Position.Top : Position.Left;
    }
    const position = vertical ? { x: lane * 148, y: column * 110 } : { x: column * 220, y: lane * 102 };
    return { id: label, type: "agent", position, targetPosition: input, sourcePosition: output,
      data: { step, state: status(step, stopped), selected: label === selected, select } };
  });

  const edges = links.filter(link => nodes.some(n => n.id === link.to)).map(({ from, to, atMs, summary }, i) => {
    const animated = active === null ? !complete && elapsed - atMs < 1250 : active === i;
    const color = animated ? "#dc2626" : "#d6807d";
    return { id: from + "-" + to, source: from, target: to, animated,
      ariaLabel: from + " to " + to + " · " + summary,
      style: { stroke: color, strokeWidth: animated ? 3 : 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color } };
  });

  const layout = nodes.map(n => n.id + n.position.y + "-" + n.position.x).join();
  return <div className="network">
    <ReactFlow key={layout} id={id} nodes={nodes} edges={edges} nodeTypes={nodeTypes}
      fitView fitViewOptions={{ padding: 0.1, maxZoom: 1.1 }} minZoom={0.3}
      nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false}
      zoomOnScroll={false} preventScrolling={false} deleteKeyCode={null}>
      <Controls showInteractive={false} orientation="horizontal"/>
    </ReactFlow>
  </div>;
}
