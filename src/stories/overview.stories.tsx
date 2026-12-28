import { AgentPlan, ApprovalCard, Avatar, Breadcrumb, Button, Card, SegmentedControl, StatusBadge, ToolCallCard } from "../index.js";

export default { title: "Overview" };

const agents = [
  { name: "Invoice triage", status: "running", note: "Matching December invoices" },
  { name: "Support replies", status: "waiting", note: "Needs one approval" },
  { name: "Contract review", status: "done", note: "14 contracts checked" },
  { name: "Lead research", status: "failed", note: "Search quota reached" },
] as const;

export const Dashboard = () => (
  <div style={{ display: "grid", gap: 16, maxWidth: 1040, margin: "0 auto" }}>
    <Breadcrumb items={[{ label: "Operations", href: "#operations" }, { label: "Agents" }]} />
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <h1 style={{ margin: 0, fontSize: 20, lineHeight: 1.4, fontWeight: 500 }}>Agents</h1>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <SegmentedControl aria-label="Show" options={[{ value: "all", label: "All", count: 4 }, { value: "attention", label: "Attention", count: 2 }]} />
        <Button variant="primary">New agent</Button>
      </div>
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 400px), 1fr))", alignItems: "start", gap: 16 }}>
      <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
        <Card title="Activity" headingLevel={2} action={<Button size="sm" variant="ghost">View all</Button>} flush>
          <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
            {agents.map((agent) => (
              <li key={agent.name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 16px", borderTop: "0.5px solid var(--cf-line-hover)" }}>
                <Avatar name={agent.name} kind="agent" size={32} decorative />
                <span style={{ flex: 1, fontWeight: 500 }}>{agent.name}<span className="cf-muted" style={{ display: "block", fontWeight: 400 }}>{agent.note}</span></span>
                <StatusBadge status={agent.status} />
              </li>
            ))}
          </ul>
        </Card>
        <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
          <ToolCallCard name="search_invoices" status="done" summary="326 found" durationMs={1800} result={{ count: 326 }} />
          <ToolCallCard name="match_orders" status="running" summary="Comparing totals" />
          <ToolCallCard name="web_search" status="failed" summary="Lead research" durationMs={420} error="Search quota reached." onRetry={() => {}} />
        </div>
      </div>
      <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
        <ApprovalCard headingLevel={2} title="Refund €240 to Ana Ruiz" agent="Support replies" risk="medium" reason="The parcel was lost and the customer asked for a refund.">
          Order 88-2041, paid by card on 12 December
        </ApprovalCard>
        <AgentPlan
          headingLevel={2}
          title="Invoice triage"
          steps={[
            { id: "1", title: "Collect open invoices", status: "done", durationMs: 1800 },
            { id: "2", title: "Match purchase orders", status: "running", detail: "212 of 326 checked" },
            { id: "3", title: "Ask Finance about mismatches", status: "queued" },
            { id: "4", title: "Post to the ledger", status: "queued" },
          ]}
        />
      </div>
    </div>
  </div>
);
