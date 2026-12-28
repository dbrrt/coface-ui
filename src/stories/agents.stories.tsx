import { useState } from "react";
import { AgentPlan, ApprovalCard, StatusBadge, ToolCallCard, type PlanStep, type RunStatus } from "../index.js";
import { Row, Stack } from "./frame.js";

export default { title: "Agents" };

const statuses: RunStatus[] = ["queued", "running", "waiting", "done", "failed", "cancelled"];
export const Statuses = () => <Row>{statuses.map((status) => <StatusBadge key={status} status={status} />)}</Row>;
Statuses.storyName = "Status Badge";

const start = Date.now() - 4000;
export const ToolCalls = () => (
  <Stack width={640}>
    <ToolCallCard name="search_invoices" status="running" summary="Looking for unmatched invoices" startedAt={start} args={{ status: "open", since: "2026-12-01" }} />
    <ToolCallCard
      name="match_orders" status="done" summary="318 of 326 matched" durationMs={2140} defaultOpen
      args={{ invoices: 326, tolerance: 0.01 }} result={{ matched: 318, unmatched: 8 }}
    />
    <ToolCallCard name="post_ledger" status="failed" summary="Posting 318 entries" durationMs={30000} error="The ledger did not respond within 30 seconds." onRetry={() => {}} />
  </Stack>
);
ToolCalls.storyName = "Tool Call Card";

const expires = Date.now() + 5 * 60_000;
export const Approvals = () => (
  <Stack width={560}>
    <ApprovalCard title="Refund €240 to Ana Ruiz" agent="Support agent" risk="medium" reason="The parcel was lost and the customer asked for a refund." expiresAt={expires}>
      Order 88-2041, paid by card on 12 December
    </ApprovalCard>
    <ApprovalCard title="Delete 1,204 archived files" agent="Storage agent" risk="high" reason="They have not been opened for two years." />
    <ApprovalCard title="Send weekly summary" agent="Report agent" defaultDecision="approved" />
  </Stack>
);
Approvals.storyName = "Approval Card";

const draft: PlanStep[] = [
  { id: "a", title: "Collect open invoices" },
  { id: "b", title: "Match them to purchase orders" },
  { id: "c", title: "Ask Finance about mismatches" },
];
export const Plans = () => {
  const [steps, setSteps] = useState(draft);
  const approve = () => setSteps(steps.map((step, index) => ({ ...step, status: index === 0 ? "running" : "queued" })));
  return (
    <Stack width={560}>
      <AgentPlan title="Review the plan" steps={steps} onStepsChange={setSteps} onApprove={approve} />
      <AgentPlan
        title="In progress"
        onRetry={() => {}}
        steps={[
          { id: "1", title: "Collect open invoices", status: "done", durationMs: 1800 },
          { id: "2", title: "Match purchase orders", status: "failed", detail: "The order service timed out", durationMs: 30000 },
          { id: "3", title: "Check currency rates", status: "running" },
          { id: "4", title: "Post to the ledger", status: "queued" },
        ]}
      />
    </Stack>
  );
};
Plans.storyName = "Agent Plan";
