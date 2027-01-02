import { useState } from "react";
import {
  AgentPlan,
  ApprovalCard,
  Avatar,
  Badge,
  Breadcrumb,
  Button,
  Card,
  SegmentedControl,
  StatusBadge,
  ToolCallCard,
  Tooltip,
  type RunStatus,
} from "../index.js";

export default { title: "Overview" };

interface AgentRow {
  name: string;
  status: RunStatus;
  note: string;
  tokens: string;
}

const initialAgents: AgentRow[] = [
  { name: "Invoice triage", status: "running", note: "Matching December invoices", tokens: "42.8k" },
  { name: "Support replies", status: "waiting", note: "Needs one refund approval", tokens: "18.4k" },
  { name: "Contract review", status: "done", note: "14 vendor contracts verified", tokens: "64.1k" },
  { name: "Lead research", status: "failed", note: "Search quota reached", tokens: "9.2k" },
];

const pillars = [
  {
    label: "Hairline Surfaces",
    detail: "0.5px shadow edges instead of heavy borders keep dense agent views calm.",
  },
  {
    label: "Accessible Base UI",
    detail: "Focus management, keyboard navigation, and ARIA built on @base-ui/react.",
  },
  {
    label: "Monochrome-First Telemetry",
    detail: "Tabular numbers and quiet neutral bars reserve colour strictly for signal.",
  },
  {
    label: "Adaptive Light & Dark",
    detail: "Pure CSS light-dark() tokens and interruptible cubic-bezier motion.",
  },
] as const;

export const Dashboard = () => {
  const [filter, setFilter] = useState("all");
  const [copied, setCopied] = useState(false);
  const [approvalDecision, setApprovalDecision] = useState<"approved" | "denied" | null>(null);
  const [searchStatus, setSearchStatus] = useState<"failed" | "running" | "done">("failed");

  const attentionCount = initialAgents.filter((a) => a.status === "waiting" || a.status === "failed").length;
  const visibleAgents =
    filter === "attention"
      ? initialAgents.filter((a) => a.status === "waiting" || a.status === "failed")
      : initialAgents;

  const handleCopyInstall = () => {
    void navigator.clipboard?.writeText("npm install coface-ui");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleRetrySearch = () => {
    setSearchStatus("running");
    window.setTimeout(() => setSearchStatus("done"), 700);
  };

  return (
    <main aria-label="Coface UI overview" style={{ display: "grid", gap: 28, maxWidth: 1060, margin: "0 auto" }}>
      {/* Editorial Intro Hero */}
      <section
        aria-label="Introduction"
        style={{
          display: "grid",
          gap: 20,
          padding: "24px 26px",
          borderRadius: "calc(var(--cf-radius) + 4px)",
          background: "var(--cf-surface)",
          boxShadow: "var(--cf-shadow)",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <Badge tone="accent" live>coface-ui</Badge>
            <Badge tone="neutral">React 19 · Base UI · MIT</Badge>
            <span className="cf-time">150+ agent &amp; analytical components</span>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                height: 30,
                padding: "0 6px 0 11px",
                borderRadius: "var(--cf-radius-sm)",
                background: "var(--cf-subtle)",
                boxShadow: "var(--cf-edge)",
                fontFamily: "var(--cf-font-mono)",
                fontSize: "var(--cf-text-sm)",
              }}
            >
              <span style={{ color: "var(--cf-ink-muted)", userSelect: "none" }}>$</span>
              <code>npm install coface-ui</code>
              <Tooltip content={copied ? "Copied to clipboard" : "Copy install command"} shortcut="⌘C">
                <Button size="sm" variant="ghost" onClick={handleCopyInstall}>
                  {copied ? "Copied" : "Copy"}
                </Button>
              </Tooltip>
            </span>
          </div>
        </div>

        <div style={{ display: "grid", gap: 8, maxWidth: 700 }}>
          <h1
            style={{
              margin: 0,
              fontSize: 25,
              lineHeight: 1.25,
              fontWeight: 600,
              letterSpacing: "-0.022em",
            }}
          >
            Quiet, high-craft React primitives for agent products &amp; analytical tools.
          </h1>
          <p className="cf-muted" style={{ fontSize: "0.875rem", lineHeight: 1.6 }}>
            Coface UI pairs crisp hairline surfaces and zero-config <code>light-dark()</code> tokens with purpose-built
            views for multi-agent runs, tool-call traces, human approvals, memory graphs, and token economics.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
            gap: 10,
            paddingTop: 4,
          }}
        >
          {pillars.map((pillar) => (
            <div
              key={pillar.label}
              style={{
                display: "grid",
                gap: 3,
                padding: "11px 13px",
                borderRadius: "var(--cf-radius)",
                background: "var(--cf-canvas)",
                boxShadow: "var(--cf-edge)",
              }}
            >
              <span style={{ fontSize: "var(--cf-text)", fontWeight: 550, letterSpacing: "-0.01em" }}>
                {pillar.label}
              </span>
              <span className="cf-muted" style={{ lineHeight: 1.45 }}>
                {pillar.detail}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Live Workspace Showcase */}
      <section aria-label="Live workspace preview" style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "grid", gap: 4 }}>
            <Breadcrumb items={[{ label: "Operations", href: "#operations" }, { label: "Agents" }]} />
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 18, lineHeight: 1.35, fontWeight: 550, letterSpacing: "-0.015em" }}>
                Live Agent Operations
              </h2>
              <Badge tone="success" dot>4 active</Badge>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <SegmentedControl
              aria-label="Filter agents"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All", count: initialAgents.length },
                { value: "attention", label: "Attention", count: attentionCount },
              ]}
            />
            <Tooltip content="Create and deploy a new workflow agent" shortcut="N">
              <Button variant="primary">New agent</Button>
            </Tooltip>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 400px), 1fr))",
            alignItems: "start",
            gap: 16,
          }}
        >
          <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
            <Card
              title="Activity"
              headingLevel={3}
              action={
                filter !== "all" ? (
                  <Button size="sm" variant="ghost" onClick={() => setFilter("all")}>
                    Show all
                  </Button>
                ) : (
                  <span className="cf-time">134.5k tok</span>
                )
              }
              flush
            >
              <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                {visibleAgents.map((agent) => (
                  <li
                    key={agent.name}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "10px 16px",
                      borderTop: "0.5px solid var(--cf-line)",
                    }}
                  >
                    <Avatar name={agent.name} kind="agent" size={32} decorative />
                    <span style={{ flex: 1, minWidth: 0, fontWeight: 500 }}>
                      {agent.name}
                      <span className="cf-muted" style={{ display: "block", fontWeight: 400 }}>
                        {agent.note}
                      </span>
                    </span>
                    <span className="cf-time">{agent.tokens}</span>
                    <StatusBadge status={agent.status} />
                  </li>
                ))}
              </ul>
            </Card>

            <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
              <ToolCallCard
                name="search_invoices"
                status="done"
                summary="326 found"
                durationMs={1800}
                result={{ count: 326 }}
              />
              <ToolCallCard name="match_orders" status="running" summary="Comparing December ledger totals" />
              <ToolCallCard
                name="web_search"
                status={searchStatus}
                summary={searchStatus === "done" ? "12 vendor profiles enriched" : "Lead research"}
                durationMs={searchStatus === "done" ? 640 : 420}
                error={searchStatus === "failed" ? "Search quota reached." : undefined}
                onRetry={searchStatus === "failed" ? handleRetrySearch : undefined}
              />
            </div>
          </div>

          <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
            <ApprovalCard
              headingLevel={3}
              title="Refund €240 to Ana Ruiz"
              agent="Support replies"
              risk="medium"
              reason="The parcel was lost in transit and the customer requested a card refund."
              decision={approvalDecision}
              onDecide={(next) => setApprovalDecision(next)}
            >
              Order 88-2041 · paid by card on 12 December
            </ApprovalCard>

            <AgentPlan
              headingLevel={3}
              title="Invoice triage"
              steps={[
                { id: "1", title: "Collect open invoices", status: "done", durationMs: 1800 },
                { id: "2", title: "Match purchase orders", status: "running", detail: "212 of 326 checked" },
                { id: "3", title: "Ask Finance about mismatches", status: "queued" },
                { id: "4", title: "Post reconciled entries to the ledger", status: "queued" },
              ]}
            />
          </div>
        </div>
      </section>
    </main>
  );
};
