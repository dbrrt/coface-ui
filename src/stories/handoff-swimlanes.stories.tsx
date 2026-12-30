import { useState } from "react";
import { HandoffSwimlanes, type HandoffLane, type HandoffTask } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Handoff Swimlanes" };

const lanes: HandoffLane[] = [
  { id: "maya", name: "Maya Lind", kind: "person", role: "Underwriter", description: "Approves limits above €1m." },
  { id: "analyst", name: "Atlas", role: "Analyst", description: "Reads accounts and works out the rating." },
  { id: "writer", name: "Quill", role: "Writer" },
  { id: "registry", name: "Registry", kind: "tool", role: "Data" },
];

const tasksWith = (decision: "waiting" | "done" | "failed"): HandoffTask[] => [
  { id: "start", lane: "maya", title: "Request", kind: "start", status: "done" },
  { id: "plan", lane: "analyst", title: "Plan the review", status: "done", facts: ["4s"] },
  { id: "fetch", lane: "registry", title: "Fetch accounts", status: "done", facts: ["12s"] },
  { id: "news", lane: "writer", title: "Summarise news", status: "done", after: ["plan"], facts: ["31s"] },
  { id: "rate", lane: "analyst", title: "Rate the buyer", status: "done", after: ["fetch", "news"], description: "Combines the ratios with payment behaviour.", facts: ["18s", "$0.04"] },
  { id: "gate", lane: "maya", title: "Approve limit", kind: "gate", status: decision, description: "Raise the limit for Nordhaven Foods to €1.2m." },
  { id: "write", lane: "writer", title: "Write the policy letter", status: decision === "done" ? "active" : decision === "failed" ? "skipped" : "queued" },
  { id: "file", lane: "registry", title: "File the decision", status: decision === "failed" ? "skipped" : "queued", after: ["write", "rate"] },
  { id: "end", lane: "maya", title: "Done", kind: "end", status: decision === "failed" ? "skipped" : "queued" },
];

const Demo = ({ width }: { width: number }) => {
  const [decision, setDecision] = useState<"waiting" | "done" | "failed">("waiting");
  return (
    <Stack width={width}>
      <HandoffSwimlanes title="Limit review" lanes={lanes} tasks={tasksWith(decision)} onApprove={() => setDecision("done")} onReject={() => setDecision("failed")} />
    </Stack>
  );
};

export const WaitingForApproval = () => <Demo width={1080} />;
export const Narrow = () => <Demo width={400} />;

export const Empty = () => (
  <Stack width={680}>
    <HandoffSwimlanes title="Limit review" lanes={lanes} tasks={[]} />
  </Stack>
);
