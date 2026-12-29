import { useState } from "react";
import { FlameGraph, FlowEditor, TraceWaterfall, type FlowStep, type TraceSpan } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Traces" };

const spans: TraceSpan[] = [
  { id: "run", name: "Close December", startMs: 0, endMs: 18_400 },
  { id: "read", parentId: "run", name: "Read invoices", startMs: 200, endMs: 6100 },
  { id: "scan", parentId: "read", name: "Scan attachments", startMs: 900, endMs: 5400 },
  { id: "rates", parentId: "run", name: "Get exchange rates", startMs: 2400, endMs: 4900, status: "failed" },
  { id: "match", parentId: "run", name: "Match orders", startMs: 6200, endMs: 15_800 },
  { id: "look", parentId: "match", name: "Look up orders", startMs: 6500, endMs: 9700 },
  { id: "compare", parentId: "match", name: "Compare totals", startMs: 9800, endMs: 15_500 },
  { id: "post", parentId: "run", name: "Post entries", startMs: 15_900, endMs: 18_200 },
];
export const Waterfall = () => {
  const [selected, setSelected] = useState("match");
  return <Stack width={720}><TraceWaterfall title="Run 88" spans={spans} selectedId={selected} onSelect={(span) => setSelected(span.id)} /></Stack>;
};
Waterfall.storyName = "Trace Waterfall";

export const Flame = () => <Stack width={720}><FlameGraph spans={spans} /></Stack>;
Flame.storyName = "Flame Graph";

const flow: FlowStep[] = [
  { id: "1", title: "Match it to an order" },
  {
    id: "2", kind: "condition", title: "Is the total over €1,000?",
    yes: [{ id: "3", title: "Ask Finance to approve" }], no: [{ id: "4", title: "Schedule the payment" }],
  },
];
export const Flow = () => {
  const [steps, setSteps] = useState(flow);
  return (
    <Stack width={720}>
      <FlowEditor title="Pay invoices" trigger="An invoice arrives" steps={steps} onChange={setSteps} />
      <FlowEditor title="Read only" trigger="A contract is about to end" steps={[{ id: "a", title: "Tell the owner" }]} />
    </Stack>
  );
};
Flow.storyName = "Flow Editor";
